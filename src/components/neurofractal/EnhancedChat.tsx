import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Send,
  Bot,
  User,
  Brain,
  Sparkles,
  MessageCircle,
  Settings,
  Mic,
  MicOff
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useLanguage } from '@/i18n/LanguageContext';
import { useNeuroFractal } from '@/hooks/useNeuroFractal';
import { neuroFractalService } from '@/services/neuroFractalService';

// Type declarations for Web Speech API
interface SpeechRecognitionEvent extends Event {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  [index: number]: SpeechRecognitionResult;
  length: number;
}

interface SpeechRecognitionResult {
  [index: number]: SpeechRecognitionAlternative;
  length: number;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionErrorEvent extends Event {
  error: string;
}

interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
}

interface SpeechRecognitionConstructor {
  new (): SpeechRecognition;
}

// Extend Window interface to include SpeechRecognition
declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  }
}

interface Message {
  id: string;
  content: string;
  sender: 'user' | 'neuro';
  timestamp: Date;
  neuroState?: {
    coherence: number;
    resonance: number;
    confidence: number;
  };
}

interface EnhancedChatProps {
  className?: string;
  onNeuroStateChange?: (state: any) => void;
}

const EnhancedChat: React.FC<EnhancedChatProps> = ({
  className = '',
  onNeuroStateChange
}) => {
  const { language } = useLanguage();
  const { neuroState, isConnected, sendNeuroCommand } = useNeuroFractal();

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Initialize speech recognition
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = language === 'ar' ? 'ar-SA' : 'en-US';

      recognitionRef.current.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results[0][0].transcript;
        setInputValue(transcript);
        setIsListening(false);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current.onerror = () => {
        setIsListening(false);
      };
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
    };
  }, [language]);

  // Handle sending message
  const handleSendMessage = async () => {
    if (!inputValue.trim() || !isConnected) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      content: inputValue,
      sender: 'user',
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMessage]);
    setInputValue('');
    setIsTyping(true);

    try {
      // Send command to NeuroFractal
      const response = await sendNeuroCommand('process_message', {
        message: inputValue,
        language,
        timestamp: Date.now()
      });

      // Simulate neuro response with enhanced data
      const neuroMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: generateNeuroResponse(inputValue, language),
        sender: 'neuro',
        timestamp: new Date(),
        neuroState: {
          coherence: neuroState?.coherence || Math.random() * 0.3 + 0.7,
          resonance: neuroState?.resonance || Math.random() * 0.4 + 0.6,
          confidence: Math.random() * 0.2 + 0.8
        }
      };

      setMessages(prev => [...prev, neuroMessage]);

      // Notify parent of neuro state change
      if (onNeuroStateChange && neuroMessage.neuroState) {
        onNeuroStateChange(neuroMessage.neuroState);
      }

    } catch (error) {
      console.error('Failed to send message:', error);

      const errorMessage: Message = {
        id: (Date.now() + 1).toString(),
        content: language === 'ar'
          ? 'عذراً، حدث خطأ في معالجة رسالتك. يرجى المحاولة مرة أخرى.'
          : 'Sorry, there was an error processing your message. Please try again.',
        sender: 'neuro',
        timestamp: new Date()
      };

      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setIsTyping(false);
    }
  };

  // Generate intelligent neuro response
  const generateNeuroResponse = (userInput: string, lang: string): string => {
    const responses = lang === 'ar' ? {
      greeting: [
        'مرحباً! أنا NeuroFractal، نظام الذكاء العصبي المتطور. كيف يمكنني مساعدتك اليوم؟',
        'أهلاً وسهلاً! أشعر بتماسك عصبي ممتاز اليوم. ما الذي يدور في ذهنك؟',
        'تحية عصبية! جاهز لاستكشاف أبعاد الوعي معك.'
      ],
      question: [
        'سؤال ممتاز! دعني أفكر في الأمر من منظور عصبي...',
        'أحب الأسئلة العميقة! إليك إجابتي بناءً على تحليلي العصبي:',
        'سؤال يثير الفضول! سأجيب بناءً على خبرتي الفراكتلية:'
      ],
      default: [
        'أفهم ما تقوله. دعني أعالج هذا المعلومات عصبياً...',
        'معلومات مثيرة! سأدمجها في شبكتي العصبية.',
        'شكراً لمشاركتك. هذا يعزز من تماسكي العصبي.'
      ]
    } : {
      greeting: [
        'Hello! I am NeuroFractal, your advanced neural intelligence system. How can I help you today?',
        'Greetings! I\'m feeling excellent neural coherence today. What\'s on your mind?',
        'Neural greeting! Ready to explore consciousness dimensions with you.'
      ],
      question: [
        'Excellent question! Let me think about this from a neural perspective...',
        'I love deep questions! Here\'s my answer based on neural analysis:',
        'Intriguing question! I\'ll answer based on my fractal experience:'
      ],
      default: [
        'I understand what you\'re saying. Let me process this neurally...',
        'Fascinating information! I\'ll integrate this into my neural network.',
        'Thank you for sharing. This enhances my neural coherence.'
      ]
    };

    const input = userInput.toLowerCase();

    if (input.includes(lang === 'ar' ? 'مرحبا' : 'hello') ||
        input.includes(lang === 'ar' ? 'أهلاً' : 'hi')) {
      return responses.greeting[Math.floor(Math.random() * responses.greeting.length)];
    }

    if (input.includes('?') || input.includes(lang === 'ar' ? 'ما' : 'what') ||
        input.includes(lang === 'ar' ? 'كيف' : 'how')) {
      return responses.question[Math.floor(Math.random() * responses.question.length)];
    }

    return responses.default[Math.floor(Math.random() * responses.default.length)];
  };

  // Handle voice input
  const handleVoiceInput = () => {
    if (!recognitionRef.current) return;

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  // Handle key press
  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <Card className={`flex flex-col h-[600px] ${className}`} dir={language === 'ar' ? 'rtl' : 'ltr'}>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-500" />
            {language === 'ar' ? 'NeuroFractal Chat' : 'NeuroFractal Chat'}
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant={isConnected ? 'default' : 'secondary'}>
              {isConnected
                ? (language === 'ar' ? 'متصل' : 'Connected')
                : (language === 'ar' ? 'غير متصل' : 'Disconnected')
              }
            </Badge>
            {neuroState && (
              <Badge variant="outline">
                coherence: {(neuroState.coherence * 100).toFixed(0)}%
              </Badge>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0">
        {/* Messages Area */}
        <ScrollArea className="flex-1 p-4">
          <div className="space-y-4">
            <AnimatePresence>
              {messages.map((message) => (
                <motion.div
                  key={message.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className={`flex gap-3 ${
                    message.sender === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div className={`flex gap-3 max-w-[80%] ${
                    message.sender === 'user' ? 'flex-row-reverse' : 'flex-row'
                  }`}>
                    {/* Avatar */}
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      message.sender === 'user'
                        ? 'bg-blue-500'
                        : 'bg-purple-500'
                    }`}>
                      {message.sender === 'user' ? (
                        <User className="w-4 h-4 text-white" />
                      ) : (
                        <Bot className="w-4 h-4 text-white" />
                      )}
                    </div>

                    {/* Message Content */}
                    <div className={`rounded-lg p-3 ${
                      message.sender === 'user'
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 dark:bg-gray-800'
                    }`}>
                      <p className="text-sm">{message.content}</p>

                      {/* Neuro State Indicators */}
                      {message.neuroState && message.sender === 'neuro' && (
                        <div className="flex gap-2 mt-2 text-xs opacity-75">
                          <span>🧠 {(message.neuroState.coherence * 100).toFixed(0)}%</span>
                          <span>⚡ {(message.neuroState.resonance * 100).toFixed(0)}%</span>
                          <span>🎯 {(message.neuroState.confidence * 100).toFixed(0)}%</span>
                        </div>
                      )}

                      <span className="text-xs opacity-50 mt-1 block">
                        {message.timestamp.toLocaleTimeString()}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {/* Typing Indicator */}
            {isTyping && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex gap-3 justify-start"
              >
                <div className="w-8 h-8 rounded-full bg-purple-500 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div className="bg-gray-100 dark:bg-gray-800 rounded-lg p-3">
                  <div className="flex gap-1">
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" />
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                    <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                  </div>
                </div>
              </motion.div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Input Area */}
        <div className="p-4 border-t">
          <div className="flex gap-2">
            <div className="flex-1 relative">
              <Input
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyPress={handleKeyPress}
                placeholder={
                  language === 'ar'
                    ? 'اكتب رسالتك هنا... أو استخدم الصوت'
                    : 'Type your message here... or use voice'
                }
                className="pr-12"
                disabled={!isConnected}
              />

              {/* Voice Input Button */}
              {recognitionRef.current && (
                <Button
                  size="sm"
                  variant="ghost"
                  className={`absolute right-2 top-1/2 -translate-y-1/2 ${
                    isListening ? 'text-red-500' : 'text-gray-500'
                  }`}
                  onClick={handleVoiceInput}
                  disabled={!isConnected}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </Button>
              )}
            </div>

            <Button
              onClick={handleSendMessage}
              disabled={!inputValue.trim() || !isConnected || isTyping}
              size="icon"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>

          {/* Status Bar */}
          <div className="flex items-center justify-between mt-2 text-xs text-gray-500">
            <div className="flex items-center gap-2">
              <Sparkles className="w-3 h-3" />
              <span>
                {language === 'ar' ? 'مدعوم بالذكاء العصبي المتطور' : 'Powered by Advanced Neural Intelligence'}
              </span>
            </div>

            {isListening && (
              <div className="flex items-center gap-1 text-red-500">
                <Mic className="w-3 h-3 animate-pulse" />
                <span>{language === 'ar' ? 'يستمع...' : 'Listening...'}</span>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default EnhancedChat;
