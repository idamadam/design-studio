'use client';

import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Clock, User, Bot, Send, ThumbsUp, ThumbsDown, Edit3, Zap, MessageCircle, ArrowLeft, Package, FileText, Brain, X, Check, RotateCcw } from 'lucide-react';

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
  },
  {
    id: '5',
    customer: 'Lisa Wang',
    message: 'Can you help me understand the difference between your Basic and Pro plans? I\'m trying to decide which one is right for my team.',
    timestamp: '22 min ago',
    priority: 'low',
    category: 'Sales Inquiry',
    status: 'pending',
    aiTriage: 'auto',
    aiReasoning: 'I can provide plan comparisons and help with feature explanations from our documentation.',
    aiAction: 'Send Lisa a detailed plan comparison with recommendations based on team size',
    contextInfo: {
      type: 'policy',
      value: 'Pricing Plans',
      details: 'Documentation available'
    }
  }
];

interface AIHumanSupportV4Props {
  viewport?: 'mobile' | 'desktop' | 'large';
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

export default function AIHumanSupportV4({ viewport, activeState, stateProps }: AIHumanSupportV4Props) {
  const [messages, setMessages] = useState<CustomerMessage[]>(mockMessages);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const [swipeDirection, setSwipeDirection] = useState<'left' | 'right' | null>(null);
  const [completedMessages, setCompletedMessages] = useState<CustomerMessage[]>([]);
  const [currentQueue, setCurrentQueue] = useState<'quick' | 'deep'>('quick');

  // State override system
  useEffect(() => {
    if (stateProps?.currentQueue !== undefined) {
      setCurrentQueue(stateProps.currentQueue);
    }
  }, [stateProps?.currentQueue]);

  useEffect(() => {
    if (stateProps?.isAnimating !== undefined) {
      setIsAnimating(stateProps.isAnimating);
    }
  }, [stateProps?.isAnimating]);

  useEffect(() => {
    if (stateProps?.swipeDirection !== undefined) {
      setSwipeDirection(stateProps.swipeDirection);
    }
  }, [stateProps?.swipeDirection]);
  const [showCompleted, setShowCompleted] = useState(false);
  
  const cardRef = useRef<HTMLDivElement>(null);
  const startX = useRef<number>(0);
  const startY = useRef<number>(0);
  const isDragging = useRef<boolean>(false);

  const quickWinMessages = messages.filter(m => m.status === 'pending' && m.aiTriage === 'auto');
  const deepWorkMessages = messages.filter(m => m.status === 'pending' && m.aiTriage === 'human');
  
  const currentQueueMessages = currentQueue === 'quick' ? quickWinMessages : deepWorkMessages;
  const currentMessage = currentQueueMessages[currentIndex];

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
      ? { color: 'text-emerald-600', label: 'AI ready', icon: Bot }
      : { color: 'text-amber-600', label: 'You needed', icon: User };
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

  const handleSwipe = (direction: 'left' | 'right') => {
    if (!currentMessage || isAnimating) return;
    
    setIsAnimating(true);
    setSwipeDirection(direction);
    
    setTimeout(() => {
      if (direction === 'right') {
        // Right swipe: Send (for AI-ready) or Handle (for human-needed)
        const updatedMessage = { 
          ...currentMessage, 
          status: 'sent' as const,
          action: currentMessage.aiTriage === 'auto' ? 'ai-sent' : 'human-taken'
        };
        setCompletedMessages(prev => [updatedMessage, ...prev]);
      }
      // Left swipe: Edit (for AI-ready) or Skip (for human-needed) - just remove from queue
      
      setMessages(prev => prev.filter(m => m.id !== currentMessage.id));
      setCurrentIndex(prev => Math.min(prev, currentQueueMessages.length - 2));
      setIsAnimating(false);
      setSwipeDirection(null);
    }, 300);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (isAnimating) return;
    startX.current = e.touches[0].clientX;
    startY.current = e.touches[0].clientY;
    isDragging.current = true;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging.current || isAnimating) return;
    
    const currentX = e.touches[0].clientX;
    const currentY = e.touches[0].clientY;
    const deltaX = currentX - startX.current;
    const deltaY = currentY - startY.current;
    
    // Only handle horizontal swipes
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
      e.preventDefault();
      
      if (cardRef.current) {
        const rotation = deltaX * 0.1;
        cardRef.current.style.transform = `translateX(${deltaX}px) rotate(${rotation}deg)`;
        cardRef.current.style.opacity = `${1 - Math.abs(deltaX) / 300}`;
      }
    }
  };

  const handleTouchEnd = () => {
    if (!isDragging.current || isAnimating) return;
    
    const deltaX = cardRef.current ? parseFloat(cardRef.current.style.transform.match(/translateX\(([^)]+)px\)/)?.[1] || '0') : 0;
    
    if (Math.abs(deltaX) > 100) {
      handleSwipe(deltaX > 0 ? 'right' : 'left');
    } else {
      // Snap back
      if (cardRef.current) {
        cardRef.current.style.transform = 'translateX(0px) rotate(0deg)';
        cardRef.current.style.opacity = '1';
      }
    }
    
    isDragging.current = false;
  };

  const resetCard = () => {
    if (cardRef.current) {
      cardRef.current.style.transform = 'translateX(0px) rotate(0deg)';
      cardRef.current.style.opacity = '1';
    }
  };

  useEffect(() => {
    resetCard();
  }, [currentIndex]);

  useEffect(() => {
    setCurrentIndex(0);
    resetCard();
  }, [currentQueue]);

  return (
    <div className="bg-gray-50 flex flex-col w-full h-full overflow-hidden">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-4 flex items-center justify-between sticky top-0 z-10">
        <h1 className="font-semibold text-gray-900">
          {currentQueue === 'quick' ? 'Quick Wins' : 'Deep Work'}
        </h1>
        <Button 
          variant="outline"
          size="sm"
          onClick={() => setShowCompleted(!showCompleted)}
        >
          {showCompleted ? 'Queue' : `Done (${completedMessages.length})`}
        </Button>
      </div>

      {/* Main Content */}
      <div className="flex-1 relative overflow-hidden min-h-0">
        {!showCompleted && (
          <>
            {currentQueueMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center p-8">
                <div className="text-center">
                  <div className="bg-green-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto mb-4">
                    <Check className="h-8 w-8 text-green-600" />
                  </div>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">All caught up!</h3>
                  <p className="text-gray-600">
                    No {currentQueue === 'quick' ? 'quick wins' : 'deep work'} messages remaining
                  </p>
                </div>
              </div>
            ) : (
              <div className="relative p-4 h-full">
                {/* Background cards */}
                {currentQueueMessages.slice(currentIndex + 1, currentIndex + 3).map((message, index) => {
                  const triage = getTriageDisplay(message.aiTriage);
                  const context = getContextDisplay(message.contextInfo);
                  
                  return (
                    <div
                      key={message.id}
                      className={`absolute inset-4 transition-all duration-300 ease-out ${
                        index === 0 ? 'scale-95 opacity-50' : 'scale-90 opacity-25'
                      }`}
                      style={{ 
                        top: `${16 + index * 8}px`,
                        zIndex: 10 - index
                      }}
                    >
                      <Card className="bg-white shadow-lg border-0 h-full">
                        <CardContent className="p-0 h-full">
                          <div className="h-full flex flex-col">
                            <div className="flex-1 p-6 overflow-y-auto">
                              <div className="flex items-center justify-between mb-4">
                                <div className="flex items-center gap-3">
                                  <Avatar className="h-10 w-10">
                                    <AvatarFallback className="bg-blue-100 text-blue-700 text-sm">
                                      {message.customer.split(' ').map(n => n[0]).join('')}
                                    </AvatarFallback>
                                  </Avatar>
                                  <div>
                                    <p className="font-medium text-gray-900">{message.customer}</p>
                                    <p className="text-xs text-gray-500">{message.timestamp}</p>
                                  </div>
                                </div>
                                <Badge className={`${getPriorityColor(message.priority)} text-xs`}>
                                  {message.priority}
                                </Badge>
                              </div>
                              
                              <div className="space-y-3 mb-4">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <Badge variant="outline" className="text-xs">
                                    {message.category}
                                  </Badge>
                                  <div className={`flex items-center gap-1 text-xs font-medium ${triage.color}`}>
                                    <triage.icon className="h-3 w-3" />
                                    <span>{triage.label}</span>
                                  </div>
                                  {context && (
                                    <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs ${context.color}`}>
                                      <context.icon className="h-3 w-3" />
                                      <span>{context.label}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                              
                              <p className="text-gray-700 leading-relaxed mb-4">{message.message}</p>
                              
                              <div className="bg-blue-50 p-3 rounded-lg">
                                <p className="text-xs text-blue-700">
                                  <span className="font-medium">AI Analysis:</span> {message.aiReasoning}
                                </p>
                              </div>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    </div>
                  );
                })}
                
                {/* Current card */}
                {currentMessage && (
                  <div
                    ref={cardRef}
                    className={`absolute inset-4 z-20 transition-all duration-300 ease-out cursor-grab ${
                      isAnimating ? (swipeDirection === 'right' ? 'translate-x-full rotate-12' : '-translate-x-full -rotate-12') : ''
                    }`}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                    style={{ 
                      transition: isAnimating ? 'transform 0.3s ease-out, opacity 0.3s ease-out' : 'none'
                    }}
                  >
                    <Card className="bg-white shadow-xl border-0 h-full">
                      <CardContent className="p-0 h-full">
                        <div className="h-full flex flex-col">
                          <div className="flex-1 p-6 overflow-y-auto">
                            <div className="flex items-center justify-between mb-4">
                              <div className="flex items-center gap-3">
                                <Avatar className="h-10 w-10">
                                  <AvatarFallback className="bg-blue-100 text-blue-700 text-sm">
                                    {currentMessage.customer.split(' ').map(n => n[0]).join('')}
                                  </AvatarFallback>
                                </Avatar>
                                <div>
                                  <p className="font-medium text-gray-900">{currentMessage.customer}</p>
                                  <p className="text-xs text-gray-500">{currentMessage.timestamp}</p>
                                </div>
                              </div>
                              <Badge className={`${getPriorityColor(currentMessage.priority)} text-xs`}>
                                {currentMessage.priority}
                              </Badge>
                            </div>
                            
                            <div className="space-y-3 mb-4">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant="outline" className="text-xs">
                                  {currentMessage.category}
                                </Badge>
                                {(() => {
                                  const triage = getTriageDisplay(currentMessage.aiTriage);
                                  return (
                                    <div className={`flex items-center gap-1 text-xs font-medium ${triage.color}`}>
                                      <triage.icon className="h-3 w-3" />
                                      <span>{triage.label}</span>
                                    </div>
                                  );
                                })()}
                                {(() => {
                                  const context = getContextDisplay(currentMessage.contextInfo);
                                  return context ? (
                                    <div className={`flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs ${context.color}`}>
                                      <context.icon className="h-3 w-3" />
                                      <span>{context.label}</span>
                                    </div>
                                  ) : null;
                                })()}
                              </div>
                            </div>
                            
                            <p className="text-gray-700 leading-relaxed mb-4">{currentMessage.message}</p>
                            
                            <div className="bg-blue-50 p-3 rounded-lg mb-4">
                              <p className="text-xs text-blue-700">
                                <span className="font-medium">AI Analysis:</span> {currentMessage.aiReasoning}
                              </p>
                            </div>
                            
                            {currentMessage.aiAction && (
                              <div className="bg-emerald-50 p-3 rounded-lg border border-emerald-200">
                                <p className="text-sm text-gray-800">
                                  <span className="font-medium text-emerald-700">Suggested Action:</span> {currentMessage.aiAction}
                                </p>
                              </div>
                            )}
                          </div>
                          
                          {/* Action Buttons on Card */}
                          <div className="p-4 border-t border-gray-100 bg-gray-50">
                            <div className="flex justify-center gap-4">
                              <Button
                                variant="outline"
                                size="sm"
                                className={`flex-1 ${
                                  currentQueue === 'quick' 
                                    ? 'border-blue-200 text-blue-600 hover:bg-blue-50' 
                                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                }`}
                                onClick={() => handleSwipe('left')}
                                disabled={isAnimating}
                              >
                                {currentQueue === 'quick' ? <Edit3 className="h-4 w-4 mr-2" /> : <X className="h-4 w-4 mr-2" />}
                                {currentQueue === 'quick' ? 'Edit' : 'Skip'}
                              </Button>
                              <Button
                                size="sm"
                                className={`flex-1 text-white ${
                                  currentQueue === 'quick'
                                    ? 'bg-emerald-600 hover:bg-emerald-700'
                                    : 'bg-amber-600 hover:bg-amber-700'
                                }`}
                                onClick={() => handleSwipe('right')}
                                disabled={isAnimating}
                              >
                                {currentQueue === 'quick' ? <Send className="h-4 w-4 mr-2" /> : <User className="h-4 w-4 mr-2" />}
                                {currentQueue === 'quick' ? 'Send' : 'Handle'}
                              </Button>
                            </div>
                          </div>
                          
                          {/* Swipe indicators */}
                          <div className="absolute inset-0 pointer-events-none">
                            <div className={`absolute top-1/2 left-4 transform -translate-y-1/2 text-white px-4 py-2 rounded-lg opacity-0 transition-opacity duration-200 ${
                              currentMessage.aiTriage === 'auto' ? 'bg-blue-500' : 'bg-gray-500'
                            }`} id="left-indicator">
                              {currentMessage.aiTriage === 'auto' ? <Edit3 className="h-5 w-5" /> : <X className="h-5 w-5" />}
                            </div>
                            <div className={`absolute top-1/2 right-4 transform -translate-y-1/2 text-white px-4 py-2 rounded-lg opacity-0 transition-opacity duration-200 ${
                              currentMessage.aiTriage === 'auto' ? 'bg-emerald-500' : 'bg-amber-500'
                            }`} id="right-indicator">
                              {currentMessage.aiTriage === 'auto' ? <Send className="h-5 w-5" /> : <User className="h-5 w-5" />}
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                )}
              </div>
            )}
          </>
        )}

        {/* Completed Messages View */}
        {showCompleted && (
          <div className="h-full overflow-y-auto">
            {completedMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center p-8">
                <div className="text-center">
                  <MessageCircle className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No completed messages</h3>
                  <p className="text-gray-600">Accepted messages will appear here</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 p-4">
                {completedMessages.map((message) => (
                  <Card key={message.id} className="bg-green-50 border-green-200">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <Avatar className="h-6 w-6">
                            <AvatarFallback className="text-xs bg-green-100 text-green-700">
                              {message.customer.split(' ').map(n => n[0]).join('')}
                            </AvatarFallback>
                          </Avatar>
                          <p className="text-sm font-medium text-gray-900">
                            {message.customer}
                          </p>
                          <span className="text-xs text-green-600">
                            {(message as any).action === 'ai-sent' ? '✓ AI Sent' : '✓ Handling'}
                          </span>
                        </div>
                        <span className="text-xs text-gray-500">{message.timestamp}</span>
                      </div>
                      <p className="text-sm text-gray-600 line-clamp-2">{message.message}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Bottom Tab Bar */}
      <div className="bg-white border-t border-gray-200 px-4 py-2 flex-shrink-0">
        <div className="flex">
          <button
            onClick={() => setCurrentQueue('quick')}
            className={`flex-1 flex flex-col items-center py-2 px-3 rounded-lg transition-colors ${
              currentQueue === 'quick'
                ? 'bg-emerald-50 text-emerald-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <div className="relative">
              <Bot className="h-6 w-6 mb-1" />
              {quickWinMessages.length > 0 && (
                <div className="absolute -top-2 -right-2 bg-emerald-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                  {quickWinMessages.length}
                </div>
              )}
            </div>
            <span className="text-xs font-medium">Quick Wins</span>
          </button>
          
          <button
            onClick={() => setCurrentQueue('deep')}
            className={`flex-1 flex flex-col items-center py-2 px-3 rounded-lg transition-colors ${
              currentQueue === 'deep'
                ? 'bg-amber-50 text-amber-600'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <div className="relative">
              <User className="h-6 w-6 mb-1" />
              {deepWorkMessages.length > 0 && (
                <div className="absolute -top-2 -right-2 bg-amber-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
                  {deepWorkMessages.length}
                </div>
              )}
            </div>
            <span className="text-xs font-medium">Deep Work</span>
          </button>
        </div>
      </div>
    </div>
  );
}