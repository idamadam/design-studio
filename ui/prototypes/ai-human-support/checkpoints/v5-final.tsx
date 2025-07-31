'use client';

import { useState, useRef, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { 
  User, Bot, Send, Edit3, 
  MessageCircle, Package, FileText, Brain, X, Check, 
  Monitor, Menu, Home
} from 'lucide-react';

import { EditAIResponseForm } from '../components/EditAIResponseForm';
import { HandleHumanForm } from '../components/HandleHumanForm';

export interface CustomerMessage {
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
    aiReasoning: 'This customer is upset about data loss and needs empathy. Your expertise in handling complex technical issues and providing emotional support makes you perfect for this situation.',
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
    aiReasoning: 'Payment issues require your careful attention and security expertise. Your ability to handle sensitive financial matters and provide personalized account support is essential here.',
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
  },
  {
    id: '6',
    customer: 'James Wilson',
    message: 'The mobile app keeps crashing when I try to upload photos. Is this a known issue?',
    timestamp: '35 min ago',
    priority: 'medium',
    category: 'Technical Support',
    status: 'pending',
    aiTriage: 'human',
    aiReasoning: 'This technical issue benefits from your diagnostic skills and personalized troubleshooting approach. Your experience with mobile app debugging makes you the ideal person to help this customer.',
    contextInfo: {
      type: 'unknown',
      details: 'Mobile app issue'
    }
  }
];

interface AIHumanSupportV5Props {
  viewport?: 'mobile' | 'desktop' | 'large';
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

export default function AIHumanSupportV5({ viewport = 'desktop', activeState, stateProps }: AIHumanSupportV5Props) {
  const [messages, setMessages] = useState<CustomerMessage[]>(mockMessages);
  const [selectedMessage, setSelectedMessage] = useState<CustomerMessage | null>(null);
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
    if (stateProps?.showEditForm !== undefined) {
      setShowEditForm(stateProps.showEditForm);
    }
  }, [stateProps?.showEditForm]);

  useEffect(() => {
    if (stateProps?.showHandleForm !== undefined) {
      setShowHandleForm(stateProps.showHandleForm);
    }
  }, [stateProps?.showHandleForm]);

  useEffect(() => {
    if (stateProps?.selectedMessageId !== undefined) {
      const message = mockMessages.find(m => m.id === stateProps.selectedMessageId);
      if (message) {
        setSelectedMessage(message);
      }
    }
  }, [stateProps?.selectedMessageId]);
  const [showCompleted, setShowCompleted] = useState(false);
  const [showEditForm, setShowEditForm] = useState(false);
  const [showHandleForm, setShowHandleForm] = useState(false);
  
  const cardRef = useRef<HTMLDivElement>(null);
  const startX = useRef<number>(0);
  const startY = useRef<number>(0);
  const isDragging = useRef<boolean>(false);

  const quickWinMessages = messages.filter(m => m.status === 'pending' && m.aiTriage === 'auto');
  const deepWorkMessages = messages.filter(m => m.status === 'pending' && m.aiTriage === 'human');
  
  const currentQueueMessages = currentQueue === 'quick' ? quickWinMessages : deepWorkMessages;
  const currentMessage = currentQueueMessages[currentIndex];

  // Auto-select first message on desktop
  useEffect(() => {
    if (currentQueueMessages.length > 0 && !selectedMessage) {
      setSelectedMessage(currentQueueMessages[0]);
    }
  }, [currentQueueMessages, selectedMessage]);

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityIcon = (priority: string) => {
    switch(priority) {
      case 'high': return '🔴';
      case 'medium': return '🟡';
      case 'low': return '🟢';
      default: return '⚪';
    }
  };

  const getTriageDisplay = (aiTriage: string) => {
    return aiTriage === 'auto' 
      ? { color: 'text-blue-600', label: 'AI ready', icon: Bot }
      : { color: 'text-indigo-600', label: 'Your expertise', icon: User };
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
    const message = currentMessage || selectedMessage;
    if (!message || isAnimating) return;
    
    setIsAnimating(true);
    setSwipeDirection(direction);
    
    setTimeout(() => {
      if (direction === 'right') {
        // Right swipe: Send (for AI-ready) or Handle (for human-needed)
        const updatedMessage = { 
          ...message, 
          status: 'sent' as const,
          action: message.aiTriage === 'auto' ? 'ai-sent' : 'human-taken'
        };
        setCompletedMessages(prev => [updatedMessage, ...prev]);
      }
      // Left swipe: Edit (for AI-ready) or Skip (for human-needed) - just remove from queue
      
      setMessages(prev => prev.filter(m => m.id !== message.id));
      setCurrentIndex(prev => Math.min(prev, currentQueueMessages.length - 2));
      setSelectedMessage(null);
      setIsAnimating(false);
      setSwipeDirection(null);
    }, 300);
  };

  const handleEditAction = (message: CustomerMessage) => {
    setSelectedMessage(message);
    if (message.aiTriage === 'auto') {
      setShowEditForm(true);
    } else {
      setShowHandleForm(true);
    }
  };

  const handlePrimaryAction = () => {
    handleSwipe('right');
  };

  const handleSaveEditedResponse = (message: CustomerMessage, editedResponse: string) => {
    const updatedMessage = { 
      ...message, 
      status: 'sent' as const,
      aiAction: editedResponse,
      action: 'ai-edited-sent'
    };
    setCompletedMessages(prev => [updatedMessage, ...prev]);
    setMessages(prev => prev.filter(m => m.id !== message.id));
    setSelectedMessage(null);
    setShowEditForm(false);
  };

  const handleSaveHumanResponse = (message: CustomerMessage, response: string, status: string) => {
    const updatedMessage = { 
      ...message, 
      status: 'sent' as const,
      humanInput: response,
      action: `human-${status}`
    };
    setCompletedMessages(prev => [updatedMessage, ...prev]);
    setMessages(prev => prev.filter(m => m.id !== message.id));
    setSelectedMessage(null);
    setShowHandleForm(false);
  };


  // Mobile touch handlers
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
    setSelectedMessage(null);
    resetCard();
  }, [currentQueue]);

  const renderMobileView = () => (
    <div className="bg-gray-50 flex flex-col w-full h-full overflow-hidden">
      {/* Mobile Header */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" className="p-2">
            <Menu className="h-5 w-5" />
          </Button>
          <h1 className="font-semibold text-gray-900 text-lg">
            {currentQueue === 'quick' ? 'AI-Assisted' : 'Personal Touch'}
          </h1>
        </div>
        
        <div className="flex items-center gap-2">
          <Button 
            variant="outline"
            size="sm"
            onClick={() => setShowCompleted(!showCompleted)}
            className="px-3 py-1.5"
          >
            {showCompleted ? (
              <X className="h-4 w-4" />
            ) : (
              <div className="flex items-center gap-1">
                <Check className="h-4 w-4" />
                <span className="text-xs">{completedMessages.length}</span>
              </div>
            )}
          </Button>
          <Button variant="ghost" size="sm" className="p-2">
            <Home className="h-4 w-4" />
          </Button>
        </div>
      </div>
      
      {/* Queue Stats Bar */}
      {!showCompleted && (
        <div className="bg-white border-b border-gray-100 px-4 py-2">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                <span className="text-gray-600">AI-Assisted: {quickWinMessages.length}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-indigo-500 rounded-full"></div>
                <span className="text-gray-600">Personal Touch: {deepWorkMessages.length}</span>
              </div>
            </div>
            <div className="text-gray-500">
              {currentIndex + 1} of {currentQueueMessages.length}
            </div>
          </div>
        </div>
      )}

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
                    No {currentQueue === 'quick' ? 'AI-assisted' : 'personal touch'} messages remaining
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
                                <Badge className={`${getPriorityColor(message.priority)} text-xs flex items-center gap-1`}>
                                  <span aria-hidden="true">{getPriorityIcon(message.priority)}</span>
                                  {message.priority}
                                </Badge>
                              </div>
                              
                              <div className="space-y-3 mb-4">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <Badge variant="outline" className="text-xs text-gray-600">
                                    {message.category}
                                  </Badge>
                                  <div className={`flex items-center gap-1 text-xs font-medium ${triage.color}`}>
                                    <triage.icon className="h-3 w-3" />
                                    <span>{triage.label}</span>
                                  </div>
                                  {context && (
                                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-md border border-gray-200 text-xs text-gray-600">
                                      <context.icon className="h-3 w-3" />
                                      <span>{context.label}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                              
                              <p className="text-gray-700 leading-relaxed mb-4">{message.message}</p>
                              
                              <div className="border-l-2 border-gray-200 pl-3">
                                <p className="text-xs text-gray-600">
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
                              <Badge className={`${getPriorityColor(currentMessage.priority)} text-xs flex items-center gap-1`}>
                                <span aria-hidden="true">{getPriorityIcon(currentMessage.priority)}</span>
                                {currentMessage.priority}
                              </Badge>
                            </div>
                            
                            <div className="space-y-3 mb-4">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant="outline" className="text-xs text-gray-600">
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
                                    <div className="flex items-center gap-1 px-2 py-0.5 rounded-md border border-gray-200 text-xs text-gray-600">
                                      <context.icon className="h-3 w-3" />
                                      <span>{context.label}</span>
                                    </div>
                                  ) : null;
                                })()}
                              </div>
                            </div>
                            
                            <p className="text-gray-700 leading-relaxed mb-4">{currentMessage.message}</p>
                            
                            <div className="border-l-2 border-gray-200 pl-3 mb-4">
                              <p className="text-xs text-gray-600">
                                <span className="font-medium">AI Analysis:</span> {currentMessage.aiReasoning}
                              </p>
                            </div>
                            
                            {currentMessage.aiAction && (
                              <div className="border-l-2 border-gray-300 pl-3">
                                <p className="text-sm text-gray-700">
                                  <span className="font-medium">Suggested Action:</span> {currentMessage.aiAction}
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
                                onClick={() => handleEditAction(currentMessage)}
                                disabled={isAnimating}
                              >
                                <Edit3 className="h-4 w-4 mr-2" />
                                {currentQueue === 'quick' ? 'Refine' : 'Add your touch'}
                              </Button>
                              <Button
                                size="sm"
                                className={`flex-1 text-white ${
                                  currentQueue === 'quick'
                                    ? 'bg-blue-600 hover:bg-blue-700'
                                    : 'bg-indigo-600 hover:bg-indigo-700'
                                }`}
                                onClick={() => handlePrimaryAction()}
                                disabled={isAnimating}
                              >
                                {currentQueue === 'quick' ? <Send className="h-4 w-4 mr-2" /> : <User className="h-4 w-4 mr-2" />}
                                {currentQueue === 'quick' ? 'Send' : 'Collaborate'}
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
                              currentMessage.aiTriage === 'auto' ? 'bg-blue-500' : 'bg-indigo-500'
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
                            {(message as any).action === 'ai-sent' ? '✓ AI Sent' : 
                             (message as any).action === 'ai-edited-sent' ? '✓ Edited & Sent' :
                             (message as any).action === 'human-taken' ? '✓ Handled' : '✓ Processed'}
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
      <div className="bg-white border-t border-gray-200 px-2 py-1 flex-shrink-0 safe-area-padding-bottom">
        <div className="flex rounded-lg bg-gray-100 p-1">
          <button
            onClick={() => {
              setCurrentQueue('quick');
              setSelectedMessage(null);
              setCurrentIndex(0);
            }}
            className={`flex-1 flex flex-col items-center py-3 px-2 rounded-md transition-all ${
              currentQueue === 'quick'
                ? 'bg-white text-blue-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <div className="relative">
              <Bot className="h-5 w-5 mb-1" />
              {quickWinMessages.length > 0 && (
                <div className="absolute -top-1 -right-1 bg-blue-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center">
                  {quickWinMessages.length}
                </div>
              )}
            </div>
            <span className="text-xs font-medium">AI-Assisted</span>
          </button>
          
          <button
            onClick={() => {
              setCurrentQueue('deep');
              setSelectedMessage(null);
              setCurrentIndex(0);
            }}
            className={`flex-1 flex flex-col items-center py-3 px-2 rounded-md transition-all ${
              currentQueue === 'deep'
                ? 'bg-white text-indigo-600 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            <div className="relative">
              <User className="h-5 w-5 mb-1" />
              {deepWorkMessages.length > 0 && (
                <div className="absolute -top-1 -right-1 bg-indigo-500 text-white text-xs rounded-full h-4 w-4 flex items-center justify-center">
                  {deepWorkMessages.length}
                </div>
              )}
            </div>
            <span className="text-xs font-medium">Personal Touch</span>
          </button>
        </div>
      </div>
    </div>
  );

  const renderDesktopView = () => (
    <div className="bg-gray-50 flex flex-col w-full h-full overflow-hidden">
      {/* Desktop Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <Monitor className="h-5 w-5 text-gray-400" aria-hidden="true" />
          <h1 className="font-semibold text-gray-900 text-lg">
            {currentQueue === 'quick' ? 'AI-Assisted' : 'Personal Touch'}
          </h1>
        </div>
        
        <div className="flex items-center gap-3">
          <Button 
            variant="outline"
            size="sm"
            onClick={() => setShowCompleted(!showCompleted)}
            className="px-3 py-1.5"
          >
            {showCompleted ? (
              <>
                <X className="h-4 w-4 mr-1" />
                Back to Queue
              </>
            ) : (
              <>
                <Check className="h-4 w-4 mr-1" />
                Completed ({completedMessages.length})
              </>
            )}
          </Button>
        </div>
      </header>
      
      {/* Queue Stats Bar */}
      {!showCompleted && (
        <div className="bg-white border-b border-gray-100 px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
                <span className="text-gray-600">AI-Assisted: {quickWinMessages.length}</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 bg-indigo-500 rounded-full"></div>
                <span className="text-gray-600">Personal Touch: {deepWorkMessages.length}</span>
              </div>
            </div>
            <div className="flex rounded-lg bg-gray-100 p-1">
              <button
                onClick={() => {
                  setCurrentQueue('quick');
                  setSelectedMessage(null);
                  setCurrentIndex(0);
                }}
                className={`flex items-center gap-2 py-2 px-4 rounded-md transition-all ${
                  currentQueue === 'quick'
                    ? 'bg-white text-blue-600 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
                aria-label={`Switch to AI-Assisted queue (${quickWinMessages.length} messages)`}
                aria-current={currentQueue === 'quick' ? 'page' : undefined}
              >
                <Bot className="h-4 w-4" />
                <span className="text-sm font-medium">AI-Assisted ({quickWinMessages.length})</span>
              </button>
              
              <button
                onClick={() => {
                  setCurrentQueue('deep');
                  setSelectedMessage(null);
                  setCurrentIndex(0);
                }}
                className={`flex items-center gap-2 py-2 px-4 rounded-md transition-all ${
                  currentQueue === 'deep'
                    ? 'bg-white text-indigo-600 shadow-sm'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
                aria-label={`Switch to Personal Touch queue (${deepWorkMessages.length} messages)`}
                aria-current={currentQueue === 'deep' ? 'page' : undefined}
              >
                <User className="h-4 w-4" />
                <span className="text-sm font-medium">Personal Touch ({deepWorkMessages.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-hidden min-h-0" role="main" aria-label="Customer support messages">
        {!showCompleted ? (
          <>
            {currentQueueMessages.length === 0 ? (
              <div className="h-full flex items-center justify-center p-8">
                <div className="text-center">
                  <div className="bg-green-100 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-4">
                    <Check className="h-10 w-10 text-green-600" />
                  </div>
                  <h3 className="text-xl font-medium text-gray-900 mb-2">All caught up!</h3>
                  <p className="text-gray-600">
                    No {currentQueue === 'quick' ? 'AI-assisted' : 'personal touch'} messages remaining
                  </p>
                </div>
              </div>
            ) : (
              <div className="h-full overflow-y-auto p-6">
                <div className="max-w-4xl mx-auto">
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {currentQueueMessages.map((message) => {
                      const triage = getTriageDisplay(message.aiTriage);
                      const context = getContextDisplay(message.contextInfo);
                      
                      return (
                        <Card key={message.id} className="bg-white hover:shadow-md transition-shadow cursor-pointer border-0 shadow-sm" role="article" aria-label={`Message from ${message.customer}, ${message.priority} priority`}>
                          <CardContent className="p-6">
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
                              <Badge className={`${getPriorityColor(message.priority)} text-xs flex items-center gap-1`}>
                                <span aria-hidden="true">{getPriorityIcon(message.priority)}</span>
                                {message.priority}
                              </Badge>
                            </div>
                            
                            <div className="space-y-3 mb-4">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge variant="outline" className="text-xs text-gray-600">
                                  {message.category}
                                </Badge>
                                <div className={`flex items-center gap-1 text-xs font-medium ${triage.color}`}>
                                  <triage.icon className="h-3 w-3" />
                                  <span>{triage.label}</span>
                                </div>
                                {context && (
                                  <div className="flex items-center gap-1 px-2 py-0.5 rounded-md border border-gray-200 text-xs text-gray-600">
                                    <context.icon className="h-3 w-3" />
                                    <span>{context.label}</span>
                                  </div>
                                )}
                              </div>
                            </div>
                            
                            <p className="text-gray-700 leading-relaxed mb-4 line-clamp-3">{message.message}</p>
                            
                            <div className="border-l-2 border-gray-200 pl-3 mb-4">
                              <p className="text-xs text-gray-600">
                                <span className="font-medium">AI Analysis:</span> {message.aiReasoning}
                              </p>
                            </div>
                            
                            {message.aiAction && (
                              <div className="border-l-2 border-gray-300 pl-3 mb-4">
                                <p className="text-sm text-gray-700">
                                  <span className="font-medium">Suggested Action:</span> {message.aiAction}
                                </p>
                              </div>
                            )}
                            
                            <div className="flex gap-2 pt-2">
                              <Button
                                variant="outline"
                                size="sm"
                                className={`flex-1 ${
                                  currentQueue === 'quick' 
                                    ? 'border-blue-200 text-blue-600 hover:bg-blue-50' 
                                    : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                                }`}
                                onClick={() => handleEditAction(message)}
                              >
                                <Edit3 className="h-4 w-4 mr-1" />
                                {currentQueue === 'quick' ? 'Refine' : 'Add your touch'}
                              </Button>
                              <Button
                                size="sm"
                                className={`flex-1 text-white ${
                                  currentQueue === 'quick'
                                    ? 'bg-blue-600 hover:bg-blue-700'
                                    : 'bg-indigo-600 hover:bg-indigo-700'
                                }`}
                                onClick={() => {
                                  setSelectedMessage(message);
                                  handlePrimaryAction();
                                }}
                              >
                                {currentQueue === 'quick' ? <Send className="h-4 w-4 mr-1" /> : <User className="h-4 w-4 mr-1" />}
                                {currentQueue === 'quick' ? 'Send' : 'Collaborate'}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="h-full overflow-y-auto p-6">
            <div className="max-w-4xl mx-auto">
              <h2 className="text-2xl font-semibold text-gray-900 mb-6">Completed Messages</h2>
              {completedMessages.length === 0 ? (
                <div className="text-center py-12">
                  <MessageCircle className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No completed messages</h3>
                  <p className="text-gray-600">Processed messages will appear here</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {completedMessages.map((message) => (
                    <Card key={message.id} className="bg-green-50 border-green-200">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-3 mb-3">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback className="text-xs bg-green-100 text-green-700">
                              {message.customer.split(' ').map(n => n[0]).join('')}
                            </AvatarFallback>
                          </Avatar>
                          <div className="flex-1">
                            <p className="font-medium text-gray-900 text-sm">{message.customer}</p>
                            <p className="text-xs text-gray-500">{message.timestamp}</p>
                          </div>
                        </div>
                        <p className="text-sm text-gray-600 line-clamp-3 mb-3">{message.message}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-green-600 font-medium">
                            {(message as any).action === 'ai-sent' ? '✓ AI Sent' : 
                             (message as any).action === 'ai-edited-sent' ? '✓ Edited & Sent' :
                             (message as any).action === 'human-taken' ? '✓ Handled' : '✓ Processed'}
                          </span>
                          <Badge className={`${getPriorityColor(message.priority)} text-xs flex items-center gap-1`}>
                            <span aria-hidden="true">{getPriorityIcon(message.priority)}</span>
                            {message.priority}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );

  const isMobile = viewport === 'mobile';
  
  return (
    <div className="h-full w-full max-w-full overflow-hidden">
      {isMobile ? renderMobileView() : renderDesktopView()}

      {/* Forms */}
      {selectedMessage && (
        <>
          <EditAIResponseForm
            message={selectedMessage}
            onSave={handleSaveEditedResponse}
            onCancel={() => setShowEditForm(false)}
            isOpen={showEditForm}
          />

          <HandleHumanForm
            message={selectedMessage}
            onSave={handleSaveHumanResponse}
            onCancel={() => setShowHandleForm(false)}
            isOpen={showHandleForm}
          />
        </>
      )}
    </div>
  );
}