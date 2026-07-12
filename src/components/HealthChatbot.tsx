
import React, { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { Send, Bot, User, Globe, Loader2, Mic, Square, Volume2, VolumeX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { chatbotLanguageFor, type ChatbotLanguage } from '@/i18n';
import { useVoiceAssist, type VoiceErrorCode } from '@/hooks/useVoiceAssist';

interface Message {
  id: string;
  content: string;
  sender: 'user' | 'bot';
  timestamp: Date;
  language: ChatbotLanguage;
}

const LANGUAGE_BADGES: Record<ChatbotLanguage, string> = {
  english: 'EN',
  twi: 'TWI',
  french: 'FR',
};

// UI locale that matches each chatbot language, for pulling localized strings.
const UI_CODE: Record<ChatbotLanguage, string> = {
  english: 'en',
  twi: 'tw',
  french: 'fr',
};

const LANGUAGE_ORDER: ChatbotLanguage[] = ['english', 'twi', 'french'];

const HealthChatbot = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const { i18n } = useTranslation();
  const [language, setLanguage] = useState<ChatbotLanguage>(
    chatbotLanguageFor(i18n.language)
  );
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Follow the app-wide language when the user changes it
  useEffect(() => {
    setLanguage(chatbotLanguageFor(i18n.language));
  }, [i18n.language]);

  // Localized strings in the chatbot's own language (which can differ from the UI language)
  const ct = i18n.getFixedT(UI_CODE[language]);

  const handleVoiceError = (code: VoiceErrorCode) => {
    const descriptions: Record<VoiceErrorCode, string> = {
      mic_denied: ct('voice.micDenied'),
      model_loading: ct('voice.modelLoading'),
      transcribe_failed: ct('voice.transcribeError'),
      speak_failed: ct('voice.speakError'),
    };
    toast({
      title: ct('chatbot.errorTitle'),
      description: descriptions[code],
      variant: 'destructive',
    });
  };

  const {
    isRecording,
    isTranscribing,
    playingId,
    startRecording,
    stopRecording,
    speak,
  } = useVoiceAssist(handleVoiceError);

  const handleMicClick = async () => {
    if (isRecording) {
      const text = await stopRecording(language);
      if (text) {
        setInput((prev) => (prev ? `${prev} ${text}` : text));
      }
    } else {
      await startRecording();
    }
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      content: input,
      sender: 'user',
      timestamp: new Date(),
      language,
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const history = messages.slice(-10).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.content,
      }));

      const { data, error } = await supabase.functions.invoke('health-chatbot', {
        body: {
          message: input,
          language,
          history,
        },
      });

      if (error) throw error;

      const botMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: data.response,
        sender: 'bot',
        timestamp: new Date(),
        language,
      };

      setMessages(prev => [...prev, botMessage]);
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: ct('chatbot.errorTitle'),
        description: ct('chatbot.errorDesc'),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const cycleLanguage = () => {
    const nextIndex = (LANGUAGE_ORDER.indexOf(language) + 1) % LANGUAGE_ORDER.length;
    setLanguage(LANGUAGE_ORDER[nextIndex]);
  };

  const suggestedQuestions = ct('chatbot.questions', { returnObjects: true }) as string[];

  if (!isOpen) {
    return (
      <div className="fixed bottom-6 right-6 z-50">
        <HoverCard>
          <HoverCardTrigger asChild>
            <Button
              onClick={() => setIsOpen(true)}
              className="h-14 w-14 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 shadow-lg text-2xl"
            >
              🤰
            </Button>
          </HoverCardTrigger>
          <HoverCardContent className="w-auto p-2" side="left">
            <div className="flex items-center space-x-2">
              <Bot className="h-4 w-4 text-purple-600" />
              <span className="text-sm font-medium">{ct('chatbot.name')}</span>
            </div>
            <p className="text-xs text-gray-600 mt-1">{ct('chatbot.companion')}</p>
          </HoverCardContent>
        </HoverCard>
      </div>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-50 w-96 h-[600px] flex flex-col">
      <Card className="flex-1 shadow-2xl border-2 border-purple-200">
        <CardHeader className="bg-gradient-to-r from-purple-500 to-pink-500 text-white rounded-t-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center text-lg">
                🤰
              </div>
              <CardTitle className="text-lg">{ct('chatbot.name')}</CardTitle>
            </div>
            <div className="flex items-center space-x-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={cycleLanguage}
                className="text-white hover:bg-white/20"
              >
                <Globe className="h-4 w-4 mr-1" />
                {LANGUAGE_BADGES[language]}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsOpen(false)}
                className="text-white hover:bg-white/20"
              >
                ×
              </Button>
            </div>
          </div>
          <p className="text-sm text-purple-100">
            {ct('chatbot.subtitle')}
          </p>
        </CardHeader>

        <CardContent className="flex-1 flex flex-col p-0">
          <ScrollArea className="flex-1 p-4">
            {messages.length === 0 && (
              <div className="space-y-4">
                <div className="text-center text-gray-500 mb-4">
                  {ct('chatbot.greeting')}
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-gray-600">
                    {ct('chatbot.suggestedLabel')}
                  </p>
                  {suggestedQuestions.map((question, index) => (
                    <Button
                      key={index}
                      variant="outline"
                      className="w-full text-left justify-start h-auto py-2 px-3 text-sm whitespace-normal"
                      onClick={() => setInput(question)}
                    >
                      {question}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex items-start space-x-2 mb-4 ${
                  message.sender === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {message.sender === 'bot' && (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center text-lg">
                    🤰
                  </div>
                )}
                <div
                  className={`max-w-[80%] p-3 rounded-lg ${
                    message.sender === 'user'
                      ? 'bg-blue-500 text-white'
                      : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                  <div className="flex items-center justify-between mt-2">
                    <p className="text-xs opacity-70">
                      {message.timestamp.toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                    <div className="flex items-center space-x-1">
                      {message.sender === 'bot' && (
                        <button
                          onClick={() => speak(message.id, message.content, message.language)}
                          className="p-1 rounded hover:bg-gray-200 text-gray-600"
                          aria-label={playingId === message.id ? ct('voice.stop') : ct('voice.listen')}
                          title={playingId === message.id ? ct('voice.stop') : ct('voice.listen')}
                        >
                          {playingId === message.id ? (
                            <VolumeX className="h-3.5 w-3.5" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" />
                          )}
                        </button>
                      )}
                      <Badge variant="outline" className="text-xs">
                        {LANGUAGE_BADGES[message.language]}
                      </Badge>
                    </div>
                  </div>
                </div>
                {message.sender === 'user' && (
                  <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
                    <User className="h-4 w-4 text-white" />
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="flex items-start space-x-2 mb-4">
                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 flex items-center justify-center text-lg">
                  🤰
                </div>
                <div className="bg-gray-100 p-3 rounded-lg">
                  <div className="flex items-center space-x-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <p className="text-sm text-gray-600">
                      {ct('chatbot.thinking')}
                    </p>
                  </div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </ScrollArea>

          <div className="p-4 border-t">
            {(isRecording || isTranscribing) && (
              <p className="text-xs text-gray-500 mb-2 flex items-center">
                {isTranscribing ? (
                  <>
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                    {ct('voice.transcribing')}
                  </>
                ) : (
                  <>
                    <span className="w-2 h-2 rounded-full bg-red-500 mr-2 animate-pulse" />
                    {ct('voice.recording')}
                  </>
                )}
              </p>
            )}
            <div className="flex space-x-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={ct('chatbot.placeholder')}
                disabled={isLoading}
                className="flex-1"
              />
              <Button
                onClick={handleMicClick}
                disabled={isLoading || isTranscribing}
                variant={isRecording ? 'destructive' : 'outline'}
                aria-label={isRecording ? ct('voice.recording') : ct('voice.tapToSpeak')}
                title={isRecording ? ct('voice.recording') : ct('voice.tapToSpeak')}
                className={isRecording ? 'animate-pulse' : 'border-purple-300 text-purple-600 hover:bg-purple-50'}
              >
                {isRecording ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
              <Button
                onClick={sendMessage}
                disabled={!input.trim() || isLoading}
                className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
              >
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default HealthChatbot;
