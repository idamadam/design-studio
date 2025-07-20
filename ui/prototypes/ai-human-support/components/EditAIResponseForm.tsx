'use client';

import { useState } from 'react';
import { CustomerMessage } from '../v5';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Send, X, Bot, Sparkles } from 'lucide-react';

interface EditAIResponseFormProps {
  message: CustomerMessage;
  onSave: (message: CustomerMessage, editedResponse: string) => void;
  onCancel: () => void;
  isOpen: boolean;
}

export function EditAIResponseForm({ message, onSave, onCancel, isOpen }: EditAIResponseFormProps) {
  const [editedResponse, setEditedResponse] = useState(message.aiAction || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    onSave(message, editedResponse);
    setIsSubmitting(false);
  };

  const getPriorityColor = (priority: string) => {
    switch(priority) {
      case 'high': return 'bg-red-100 text-red-800';
      case 'medium': return 'bg-yellow-100 text-yellow-800';
      case 'low': return 'bg-green-100 text-green-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <Card className="w-full max-w-2xl max-h-[90vh] overflow-hidden">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-emerald-100 p-2 rounded-lg">
                <Bot className="h-5 w-5 text-emerald-600" />
              </div>
              <CardTitle className="text-lg">Edit AI Response</CardTitle>
            </div>
            <Button variant="ghost" size="sm" onClick={onCancel}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* Customer Context */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex items-center gap-3 mb-3">
              <Avatar className="h-8 w-8">
                <AvatarFallback className="bg-blue-100 text-blue-700 text-xs">
                  {message.customer.split(' ').map(n => n[0]).join('')}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-sm">{message.customer}</span>
                  <Badge className={`${getPriorityColor(message.priority)} text-xs`}>
                    {message.priority}
                  </Badge>
                </div>
                <p className="text-xs text-gray-500">{message.timestamp}</p>
              </div>
            </div>
            <p className="text-sm text-gray-700 mb-3">{message.message}</p>
            <div className="bg-blue-50 p-3 rounded border border-blue-200">
              <p className="text-xs text-blue-700">
                <span className="font-medium">AI Analysis:</span> {message.aiReasoning}
              </p>
            </div>
          </div>

          {/* Edit Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="response" className="block text-sm font-medium text-gray-700 mb-2">
                Edit Response
              </label>
              <Textarea
                id="response"
                value={editedResponse}
                onChange={(e) => setEditedResponse(e.target.value)}
                placeholder="Enter your response..."
                className="min-h-[120px] resize-none"
                required
              />
            </div>

            <div className="bg-emerald-50 p-3 rounded border border-emerald-200">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                <span className="text-sm font-medium text-emerald-800">AI Enhancement Suggestions</span>
              </div>
              <ul className="text-xs text-emerald-700 space-y-1">
                <li>• Consider adding a personal touch to make the response warmer</li>
                <li>• Include specific next steps or timeline if applicable</li>
                <li>• Acknowledge the customer's feelings or concerns</li>
              </ul>
            </div>

            <div className="flex gap-3 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={onCancel}
                disabled={isSubmitting}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || !editedResponse.trim()}
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Send Response
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}