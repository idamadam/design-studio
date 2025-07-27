 'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Clock, User, Bot, Send, ThumbsUp, ThumbsDown, Edit3, Zap, Menu, MessageCircle, Settings, ArrowLeft } from 'lucide-react';

interface CustomerMessage {
  id: string;
  customer: string;
  message: string;
  timestamp: string;
  priority: 'low' | 'medium' | 'high';
  category: string;
  aiSuggestion?: string;
  humanInput?: string;
  status: 'pending' | 'draft' | 'sent';
}

const mockMessages: CustomerMessage[] = [
  {
    id: '1',
    customer: 'Sarah Johnson',
    message: 'Hi, I ordered a laptop 3 days ago but haven\'t received any shipping updates. Can you help me track my order #LP-2024-891?',
    timestamp: '2 min ago',
    priority: 'medium',
    category: 'Order Tracking',
    status: 'pending'
  },
  {
    id: '2',
    customer: 'Mike Chen',
    message: 'Your software crashed and I lost all my work! This is completely unacceptable. I need a refund immediately.',
    timestamp: '5 min ago',
    priority: 'high',
    category: 'Technical Support',
    status: 'pending'
  },
  {
    id: '3',
    customer: 'Emily Rodriguez',
    message: 'I love your product! Just wondering if you have any student discounts available?',
    timestamp: '12 min ago',
    priority: 'low',
    category: 'Sales Inquiry',
    status: 'draft'
  }
];

interface AIHumanSupportV1Props {
  viewport?: 'mobile' | 'desktop' | 'large';
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

export default function AIHumanSupportPrototype({ viewport, activeState, stateProps }: AIHumanSupportV1Props) {
  const [messages, setMessages] = useState<CustomerMessage[]>(mockMessages);
  const [selectedMessage, setSelectedMessage] = useState<CustomerMessage | null>(null);
  const [autonomyLevel, setAutonomyLevel] = useState([50]);
  const [aiSuggestion, setAiSuggestion] = useState('');
  const [humanInput, setHumanInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentView, setCurrentView] = useState<'queue' | 'response' | 'settings'>('queue');
  const [showMobileMenu, setShowMobileMenu] = useState(false);

  // State override system
  useEffect(() => {
    if (stateProps?.currentView !== undefined) {
      setCurrentView(stateProps.currentView);
    }
  }, [stateProps?.currentView]);

  useEffect(() => {
    if (stateProps?.autonomyLevel !== undefined) {
      setAutonomyLevel([stateProps.autonomyLevel]);
    }
  }, [stateProps?.autonomyLevel]);

  const autonomyLabels = [
    { value: 0, label: 'Full Manual', desc: 'Human writes everything' },
    { value: 25, label: 'Some Automation', desc: 'AI suggests, human approves' },
    { value: 50, label: 'Balanced', desc: 'AI drafts, human edits' },
    { value: 75, label: 'Most Automation', desc: 'AI handles routine, human reviews' },
    { value: 100, label: 'Full Automation', desc: 'AI responds automatically' }
  ];

  const getCurrentAutonomyMode = () => {
    const level = autonomyLevel[0];
    if (level <= 12.5) return autonomyLabels[0];
    if (level <= 37.5) return autonomyLabels[1];
    if (level <= 62.5) return autonomyLabels[2];
    if (level <= 87.5) return autonomyLabels[3];
    return autonomyLabels[4];
  };

  const generateAISuggestion = async (message: CustomerMessage) => {
    setIsGenerating(true);
    
    // Simulate AI processing time
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const suggestions = {
      'Order Tracking': 'Hi Sarah! I apologize for the lack of updates. I\'ve located your order #LP-2024-891 - it\'s currently in transit and should arrive by tomorrow evening. I\'ll send you a tracking link so you can monitor its progress. Is there anything else I can help you with?',
      'Technical Support': 'Hi Mike, I sincerely apologize for the frustration caused by this crash. I understand how important your work is. Let me escalate this to our technical team immediately and arrange a full data recovery attempt. I\'ll also process a refund if we can\'t resolve this within 24 hours. Can you share what you were working on when the crash occurred?',
      'Sales Inquiry': 'Hi Emily! Thank you for the kind words about our product! We do offer a 20% student discount. I\'ll send you a verification form - once approved, you\'ll receive a discount code valid for 6 months. Would you like me to email this to you?'
    };
    
    setAiSuggestion(suggestions[message.category as keyof typeof suggestions] || 'I understand your concern. Let me help you with this issue.');
    setIsGenerating(false);
  };

  const handleMessageSelect = (message: CustomerMessage) => {
    setSelectedMessage(message);
    setHumanInput(message.humanInput || '');
    setCurrentView('response');
    
    if (autonomyLevel[0] > 12.5) {
      generateAISuggestion(message);
    }
  };

  const handleSendResponse = () => {
    if (!selectedMessage) return;
    
    const response = autonomyLevel[0] <= 12.5 ? humanInput : 
                    autonomyLevel[0] >= 87.5 ? aiSuggestion : 
                    humanInput || aiSuggestion;
    
    setMessages(prev => prev.map(msg => 
      msg.id === selectedMessage.id 
        ? { ...msg, status: 'sent' as const, humanInput: response }
        : msg
    ));
    
    setSelectedMessage(null);
    setAiSuggestion('');
    setHumanInput('');
    setCurrentView('queue');
  };

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const currentMode = getCurrentAutonomyMode();

  return (
    <div className="bg-white flex flex-col w-full h-full">
      {/* Mobile Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        {currentView === 'response' && selectedMessage ? (
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={() => setCurrentView('queue')}
            className="p-1"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
        ) : (
          <div className="w-8" />
        )}
        
        <h1 className="font-semibold text-gray-900">
          {currentView === 'queue' && 'Support Queue'}
          {currentView === 'response' && 'Response'}
          {currentView === 'settings' && 'Settings'}
        </h1>
        
        <Button 
          variant="ghost" 
          size="sm" 
          onClick={() => setCurrentView(currentView === 'settings' ? 'queue' : 'settings')}
          className="p-1"
        >
          <Settings className="h-5 w-5" />
        </Button>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        {/* Settings View */}
        {currentView === 'settings' && (
          <div className="p-4 space-y-6">
            <div>
              <h2 className="text-lg font-semibold mb-4">Autonomy Level</h2>
              <Card>
                <CardContent className="p-4">
                  <div className="space-y-4">
                    <div className="flex flex-col gap-2">
                      <span className="text-sm font-medium">{currentMode.label}</span>
                      <Badge variant="outline" className="self-start text-xs">
                        {currentMode.desc}
                      </Badge>
                    </div>
                    <Slider
                      value={autonomyLevel}
                      onValueChange={setAutonomyLevel}
                      max={100}
                      step={25}
                      className="w-full"
                    />
                    <div className="grid grid-cols-5 text-xs text-gray-500 gap-1">
                      <span className="text-center">Manual</span>
                      <span className="text-center">Some</span>
                      <span className="text-center">Balanced</span>
                      <span className="text-center">Most</span>
                      <span className="text-center">Full</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Message Queue View */}
        {currentView === 'queue' && (
          <div className="h-full">
            <div className="p-3 border-b border-gray-100">
              <div className="flex items-center gap-2 text-sm text-gray-600">
                <MessageCircle className="h-4 w-4" />
                <span>{messages.filter(m => m.status === 'pending').length} pending messages</span>
              </div>
            </div>
            
            <div className="space-y-0">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className="p-4 border-b border-gray-100 active:bg-gray-50 cursor-pointer"
                  onClick={() => handleMessageSelect(message)}
                >
                  <div className="flex items-start gap-3">
                    <Avatar className="h-10 w-10 mt-1">
                      <AvatarFallback className="text-sm bg-blue-100 text-blue-700">
                        {message.customer.split(' ').map(n => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {message.customer}
                        </p>
                        <Badge 
                          className={`${getPriorityColor(message.priority)} text-xs px-1.5 py-0.5`}
                        >
                          {message.priority}
                        </Badge>
                      </div>
                      
                      <p className="text-sm text-gray-600 line-clamp-2 mb-2">
                        {message.message}
                      </p>
                      
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            {message.category}
                          </Badge>
                          <span className="text-xs text-gray-500">{message.timestamp}</span>
                        </div>
                        <Badge 
                          variant={message.status === 'sent' ? 'default' : 'secondary'}
                          className="text-xs"
                        >
                          {message.status}
                        </Badge>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Response View */}
        {currentView === 'response' && selectedMessage && (
          <div className="h-full flex flex-col">
            {/* Customer Message */}
            <div className="p-4 bg-gray-50 border-b border-gray-200">
              <div className="flex items-start gap-3 mb-3">
                <Avatar className="h-10 w-10">
                  <AvatarFallback className="bg-blue-100 text-blue-700">
                    {selectedMessage.customer.split(' ').map(n => n[0]).join('')}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <p className="font-medium text-gray-900">{selectedMessage.customer}</p>
                    <Badge className={`${getPriorityColor(selectedMessage.priority)} text-xs`}>
                      {selectedMessage.priority}
                    </Badge>
                  </div>
                  <p className="text-xs text-gray-500 mb-2">{selectedMessage.timestamp}</p>
                  <Badge variant="outline" className="text-xs">
                    {selectedMessage.category}
                  </Badge>
                </div>
              </div>
              <p className="text-sm text-gray-700 leading-relaxed">{selectedMessage.message}</p>
            </div>

            {/* Response Content */}
            <div className="flex-1 p-4 space-y-4 overflow-y-auto">
              {/* AI Suggestion */}
              {autonomyLevel[0] > 12.5 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-blue-500" />
                    <span className="text-sm font-medium">AI Suggestion</span>
                  </div>
                  <div className="bg-blue-50 p-3 rounded-lg">
                    {isGenerating ? (
                      <div className="flex items-center gap-2 text-blue-600">
                        <div className="animate-spin h-4 w-4 border-2 border-blue-600 border-t-transparent rounded-full"></div>
                        <span className="text-sm">Generating...</span>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-700 leading-relaxed">{aiSuggestion}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Human Input */}
              {autonomyLevel[0] < 87.5 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Edit3 className="h-4 w-4 text-green-500" />
                    <span className="text-sm font-medium">
                      {autonomyLevel[0] <= 12.5 ? 'Your Response' : 'Edit Response'}
                    </span>
                  </div>
                  <Textarea
                    value={humanInput}
                    onChange={(e) => setHumanInput(e.target.value)}
                    placeholder={autonomyLevel[0] <= 12.5 ? 'Type your response...' : 'Edit or write your own...'}
                    className="min-h-[120px] text-sm"
                  />
                </div>
              )}
            </div>

            {/* Action Bar */}
            <div className="p-4 border-t border-gray-200 bg-white">
              <div className="flex items-center gap-3">
                <Button 
                  onClick={handleSendResponse}
                  disabled={autonomyLevel[0] <= 12.5 && !humanInput.trim()}
                  className="flex-1 h-12 text-sm font-medium"
                >
                  <Send className="h-4 w-4 mr-2" />
                  Send Response
                </Button>
                
                {autonomyLevel[0] > 12.5 && (
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" className="h-12 w-12 p-0">
                      <ThumbsUp className="h-4 w-4" />
                    </Button>
                    <Button variant="outline" size="sm" className="h-12 w-12 p-0">
                      <ThumbsDown className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Empty State for Response View */}
        {currentView === 'response' && !selectedMessage && (
          <div className="h-full flex items-center justify-center p-4">
            <div className="text-center text-gray-500">
              <MessageCircle className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>No message selected</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
