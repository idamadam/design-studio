'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Clock, User, Bot, Send, ThumbsUp, ThumbsDown, Edit3, Zap, MessageCircle, ArrowLeft, Package, FileText, Brain } from 'lucide-react';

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
  aiTriage: 'auto' | 'human';
  aiReasoning: string;
  aiAction?: string;
  contextInfo?: {
    type: 'order' | 'policy' | 'account' | 'unknown';
    value?: string;
    details?: string;
  };
}

const mockMessages: CustomerMessage[] = [
  {
    id: '1',
    customer: 'Sarah Johnson',
    message: 'Hi, I ordered a laptop 3 days ago but haven\'t received any shipping updates. Can you help me track my order #LP-2024-891?',
    timestamp: '2 min ago',
    priority: 'medium',
    category: 'Order Tracking',
    status: 'pending',
    aiTriage: 'auto',
    aiReasoning: 'I can handle this because I have access to order tracking systems and the customer provided their order number.',
    aiAction: 'Reply to Sarah apologizing for no updates and send tracking link for order #LP-2024-891',
    contextInfo: {
      type: 'order',
      value: '#LP-2024-891',
      details: 'Order tracking available'
    }
  },
  {
    id: '2',
    customer: 'Mike Chen',
    message: 'Your software crashed and I lost all my work! This is completely unacceptable. I need a refund immediately.',
    timestamp: '5 min ago',
    priority: 'high',
    category: 'Technical Support',
    status: 'pending',
    aiTriage: 'human',
    aiReasoning: 'This customer is upset about data loss and needs empathy. I haven\'t encountered this specific crash scenario before, so a human should handle this personally.',
    contextInfo: {
      type: 'unknown',
      details: 'New technical issue'
    }
  },
  {
    id: '3',
    customer: 'Emily Rodriguez',
    message: 'I love your product! Just wondering if you have any student discounts available?',
    timestamp: '12 min ago',
    priority: 'low',
    category: 'Sales Inquiry',
    status: 'pending',
    aiTriage: 'auto',
    aiReasoning: 'I can handle this because student discount policies are well-documented in our knowledge base.',
    aiAction: 'Reply to Emily with student discount info and verification form',
    contextInfo: {
      type: 'policy',
      value: 'Student Discounts',
      details: 'Policy documented'
    }
  },
  {
    id: '4',
    customer: 'David Park',
    message: 'I need to update my payment method but the website keeps showing an error. This is urgent as my subscription expires today.',
    timestamp: '18 min ago',
    priority: 'high',
    category: 'Account Issues',
    status: 'pending',
    aiTriage: 'human',
    aiReasoning: 'Payment issues can be sensitive and I don\'t have enough context about this specific error. A human should verify the account details securely.',
    contextInfo: {
      type: 'account',
      details: 'Requires verification'
    }
  }
];

interface AIHumanSupportV3Props {
  viewport?: 'mobile' | 'desktop' | 'large';
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

export default function AIHumanSupportV3({ viewport, activeState, stateProps }: AIHumanSupportV3Props) {
  const [messages, setMessages] = useState<CustomerMessage[]>(mockMessages);
  const [selectedMessage, setSelectedMessage] = useState<CustomerMessage | null>(null);
  const [aiSuggestion, setAiSuggestion] = useState('');
  const [humanInput, setHumanInput] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentView, setCurrentView] = useState<'queue' | 'response'>('queue');

  // State override system
  useEffect(() => {
    if (stateProps?.currentView !== undefined) {
      setCurrentView(stateProps.currentView);
    }
  }, [stateProps?.currentView]);

  useEffect(() => {
    if (stateProps?.selectedMessageId !== undefined) {
      const message = mockMessages.find(m => m.id === stateProps.selectedMessageId);
      if (message) {
        setSelectedMessage(message);
        setCurrentView('response');
      }
    }
  }, [stateProps?.selectedMessageId]);

  const generateAISuggestion = async (message: CustomerMessage) => {
    setIsGenerating(true);
    
    // Simulate AI processing time
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const suggestions = {
      'Order Tracking': 'Hi Sarah! I\'ve located your order #LP-2024-891 - it\'s currently in transit with FedEx and should arrive by tomorrow evening at 6 PM. I\'ve sent the tracking link to your email. Your laptop was shipped from our Denver warehouse and is on schedule! Is there anything else I can help you with?',
      'Technical Support': 'Hi Mike, I sincerely apologize for the frustration caused by this crash. I understand how important your work is. Let me escalate this to our technical team immediately and arrange a full data recovery attempt. I\'ll also process a refund if we can\'t resolve this within 24 hours. Can you share what you were working on when the crash occurred?',
      'Sales Inquiry': 'Hi Emily! Thank you for the kind words about our product! We do offer a 20% student discount through our education program. I\'ll send you a verification form - once your student status is approved, you\'ll receive a discount code valid for 6 months. Would you like me to email this to you?',
      'Account Issues': 'Hi David, I understand this is urgent with your subscription expiring today. Let me help you update your payment method safely. I\'ll need to verify your account first - can you confirm the email address associated with your account? I can also extend your subscription by 24 hours while we resolve this.'
    };
    
    setAiSuggestion(suggestions[message.category as keyof typeof suggestions] || 'I understand your concern. Let me help you with this issue.');
    setIsGenerating(false);
  };

  const handleMessageSelect = (message: CustomerMessage) => {
    setSelectedMessage(message);
    setHumanInput(message.humanInput || '');
    setCurrentView('response');
    
    if (message.aiTriage === 'auto') {
      generateAISuggestion(message);
    }
  };

  const handleSendResponse = () => {
    if (!selectedMessage) return;
    
    const response = selectedMessage.aiTriage === 'human' ? humanInput : aiSuggestion;
    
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

  const handleQuickSend = (message: CustomerMessage) => {
    generateAISuggestion(message).then(() => {
      setMessages(prev => prev.map(msg => 
        msg.id === message.id 
          ? { ...msg, status: 'sent' as const }
          : msg
      ));
    });
  };

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getTriageDisplay = (aiTriage: string) => {
    return aiTriage === 'auto' 
      ? { color: 'text-emerald-600', label: 'AI ready' }
      : { color: 'text-amber-600', label: 'You needed' };
  };

  const getContextIcon = (type: string) => {
    switch(type) {
      case 'order': return Package;
      case 'policy': return FileText;
      case 'account': return User;
      default: return Brain;
    }
  };

  const getContextDisplay = (contextInfo?: CustomerMessage['contextInfo']) => {
    if (!contextInfo) return null;
    
    const Icon = getContextIcon(contextInfo.type);
    
    switch(contextInfo.type) {
      case 'order':
        return {
          icon: Icon,
          label: contextInfo.value,
          color: 'bg-blue-50 text-blue-700 border-blue-200'
        };
      case 'policy':
        return {
          icon: Icon,
          label: contextInfo.value,
          color: 'bg-green-50 text-green-700 border-green-200'
        };
      case 'account':
        return {
          icon: Icon,
          label: 'Account Info',
          color: 'bg-purple-50 text-purple-700 border-purple-200'
        };
      default:
        return {
          icon: Icon,
          label: 'Unknown Context',
          color: 'bg-gray-50 text-gray-700 border-gray-200'
        };
    }
  };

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
        </h1>
        
        <div className="w-8" />
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        {/* Message Queue View */}
        {currentView === 'queue' && (
          <div className="h-full overflow-y-auto">
            {/* Inbox Section */}
            <div className="border-b border-gray-200">
              <div className="p-3 bg-gray-50 border-b border-gray-100">
                <div className="flex items-center gap-2 text-sm text-gray-700">
                  <MessageCircle className="h-4 w-4" />
                  <span className="font-medium">Inbox</span>
                  <span className="text-gray-500">•</span>
                  <span className="text-gray-600">
                    {messages.filter(m => m.status === 'pending').length} messages • 
                    {messages.filter(m => m.aiTriage === 'auto' && m.status === 'pending').length} AI ready • 
                    {messages.filter(m => m.aiTriage === 'human' && m.status === 'pending').length} need you
                  </span>
                </div>
              </div>
              
              <div>
                {messages.filter(m => m.status === 'pending').map((message) => {
                  const triage = getTriageDisplay(message.aiTriage);
                  const context = getContextDisplay(message.contextInfo);
                  
                  return (
                    <div
                      key={message.id}
                      className="p-5 border-b border-gray-100 active:bg-gray-50 cursor-pointer"
                      onClick={() => handleMessageSelect(message)}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarFallback className="text-xs bg-blue-100 text-blue-700">
                                {message.customer.split(' ').map(n => n[0]).join('')}
                              </AvatarFallback>
                            </Avatar>
                            <p className="text-sm font-medium text-gray-900">
                              {message.customer}
                            </p>
                          </div>
                          <span className="text-xs text-gray-500">{message.timestamp}</span>
                        </div>
                          
                        <p className="text-sm text-gray-600 line-clamp-2 mb-3">
                          {message.message}
                        </p>
                          
                          <div>
                            {message.aiTriage === 'auto' && message.aiAction ? (
                              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 space-y-3">
                                <p className="text-sm text-gray-800 leading-relaxed">
                                  <span className="font-medium">AI action:</span> {message.aiAction}
                                  {message.contextInfo && (
                                    <span className={`ml-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs ${getContextDisplay(message.contextInfo)?.color}`}>
                                      {(() => {
                                        const context = getContextDisplay(message.contextInfo);
                                        return context ? (
                                          <>
                                            <context.icon className="h-3 w-3" />
                                            <span>{context.label}</span>
                                          </>
                                        ) : null;
                                      })()}
                                    </span>
                                  )}
                                </p>
                                <div className="flex gap-2">
                                  <Button 
                                    className="flex-1 h-9 text-sm font-medium bg-green-600 hover:bg-green-700 text-white"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleQuickSend(message);
                                    }}
                                  >
                                    <Send className="h-4 w-4 mr-2" />
                                    Send
                                  </Button>
                                  <Button 
                                    variant="outline"
                                    className="flex-1 h-9 text-sm font-medium text-gray-700 border-gray-200 hover:bg-gray-50"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleMessageSelect(message);
                                    }}
                                  >
                                    <Edit3 className="h-4 w-4 mr-2" />
                                    Edit
                                  </Button>
                                </div>
                              </div>
                            ) : message.aiTriage === 'human' && message.aiReasoning ? (
                              <p className="text-sm text-gray-700 leading-relaxed">
                                <span className={`font-medium ${triage.color}`}>{triage.label}:</span> {message.aiReasoning}
                              </p>
                            ) : null}
                          </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            
            {/* Completed Section */}
            {messages.filter(m => m.status === 'sent').length > 0 && (
              <div>
                <div className="p-3 bg-gray-50 border-b border-gray-100">
                  <div className="flex items-center gap-2 text-sm text-gray-700">
                    <span className="font-medium">Completed</span>
                    <span className="text-gray-500">•</span>
                    <span className="text-gray-600">
                      {messages.filter(m => m.status === 'sent').length} sent
                    </span>
                  </div>
                </div>
                
                <div>
                  {messages.filter(m => m.status === 'sent').map((message) => (
                    <div
                      key={message.id}
                      className="p-5 border-b border-gray-100 opacity-60"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center gap-2">
                            <Avatar className="h-6 w-6">
                              <AvatarFallback className="text-xs bg-gray-100 text-gray-600">
                                {message.customer.split(' ').map(n => n[0]).join('')}
                              </AvatarFallback>
                            </Avatar>
                            <p className="text-sm font-medium text-gray-700">
                              {message.customer} <span className="text-xs text-green-600 font-normal">✓ Replied</span>
                            </p>
                          </div>
                          <span className="text-xs text-gray-400">{message.timestamp}</span>
                        </div>
                          
                        <p className="text-sm text-gray-500 line-clamp-2 mb-2">
                          {message.message}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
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
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-xs">
                      {selectedMessage.category}
                    </Badge>
                    {(() => {
                      const triage = getTriageDisplay(selectedMessage.aiTriage);
                      return (
                        <span className={`text-xs font-medium ${triage.color}`}>
                          {triage.label}
                        </span>
                      );
                    })()}
                    {(() => {
                      const context = getContextDisplay(selectedMessage.contextInfo);
                      return context ? (
                        <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs ${context.color}`}>
                          <context.icon className="h-3 w-3" />
                          <span>{context.label}</span>
                        </div>
                      ) : null;
                    })()}
                  </div>
                </div>
              </div>
              <p className="text-sm text-gray-700 leading-relaxed">{selectedMessage.message}</p>
              <div className="mt-3 p-2 bg-blue-50 rounded-md">
                <p className="text-xs text-blue-700">
                  <span className="font-medium">AI Analysis:</span> {selectedMessage.aiReasoning}
                </p>
              </div>
            </div>

            {/* Response Content */}
            <div className="flex-1 p-4 space-y-4 overflow-y-auto">
              {/* AI Suggestion for Auto Messages */}
              {selectedMessage.aiTriage === 'auto' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Bot className="h-4 w-4 text-emerald-500" />
                    <span className="text-sm font-medium">AI Response Ready</span>
                  </div>
                  <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-100">
                    {isGenerating ? (
                      <div className="flex items-center gap-2 text-emerald-600">
                        <div className="animate-spin h-4 w-4 border-2 border-emerald-600 border-t-transparent rounded-full"></div>
                        <span className="text-sm">Generating response...</span>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-700 leading-relaxed">{aiSuggestion}</p>
                    )}
                  </div>
                </div>
              )}

              {/* Human Input for Human Messages */}
              {selectedMessage.aiTriage === 'human' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-amber-500" />
                    <span className="text-sm font-medium">Your Personal Touch Needed</span>
                  </div>
                  <div className="bg-amber-50 p-3 rounded-lg border border-amber-100 mb-3">
                    <p className="text-xs text-amber-700">
                      This customer needs human empathy and expertise that I can't provide yet.
                    </p>
                  </div>
                  <Textarea
                    value={humanInput}
                    onChange={(e) => setHumanInput(e.target.value)}
                    placeholder="Write your personal response..."
                    className="min-h-[120px] text-sm"
                  />
                </div>
              )}
            </div>

            {/* Preview Section */}
            {((selectedMessage.aiTriage === 'auto' && aiSuggestion) || (selectedMessage.aiTriage === 'human' && humanInput.trim())) && (
              <div className="p-4 border-t border-gray-100 bg-gray-50">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <Send className="h-3 w-3 text-gray-500" />
                    <span className="text-xs font-medium text-gray-700">Preview - This will be sent:</span>
                  </div>
                  <div className="bg-white p-3 rounded-lg border text-sm text-gray-700 leading-relaxed">
                    {selectedMessage.aiTriage === 'auto' ? aiSuggestion : humanInput}
                  </div>
                </div>
              </div>
            )}

            {/* Action Bar */}
            <div className="p-4 border-t border-gray-200 bg-white">
              <div className="flex items-center gap-3">
                <Button 
                  onClick={handleSendResponse}
                  disabled={
                    (selectedMessage.aiTriage === 'human' && !humanInput.trim()) ||
                    (selectedMessage.aiTriage === 'auto' && !aiSuggestion)
                  }
                  className="flex-1 h-12 text-sm font-medium bg-green-600 hover:bg-green-700 text-white"
                >
                  <Send className="h-4 w-4 mr-2" />
                  {selectedMessage.aiTriage === 'auto' ? 'Send AI Response' : 'Send Your Response'}
                </Button>
                
                {selectedMessage.aiTriage === 'auto' && (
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