'use client';

import { useState } from 'react';
import { CustomerMessage } from '../v5';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { User, Send, X, Clock, CheckCircle } from 'lucide-react';

interface HandleHumanFormProps {
  message: CustomerMessage;
  onSave: (message: CustomerMessage, response: string, status: string) => void;
  onCancel: () => void;
  isOpen: boolean;
}

export function HandleHumanForm({ message, onSave, onCancel, isOpen }: HandleHumanFormProps) {
  const [response, setResponse] = useState('');
  const [status, setStatus] = useState('respond');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1000));
    
    onSave(message, response, status);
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
              <div className="bg-amber-100 p-2 rounded-lg">
                <User className="h-5 w-5 text-amber-600" />
              </div>
              <CardTitle className="text-lg">Handle Customer Request</CardTitle>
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

          {/* Handle Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="status" className="text-sm font-medium text-gray-700">
                How do you want to handle this?
              </Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select action" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="respond">
                    <div className="flex items-center gap-2">
                      <Send className="h-4 w-4" />
                      <span>Respond immediately</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="escalate">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span>Escalate to specialist</span>
                    </div>
                  </SelectItem>
                  <SelectItem value="resolve">
                    <div className="flex items-center gap-2">
                      <CheckCircle className="h-4 w-4" />
                      <span>Mark as resolved</span>
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="response" className="text-sm font-medium text-gray-700">
                {status === 'respond' ? 'Your Response' : 
                 status === 'escalate' ? 'Escalation Notes' : 
                 'Resolution Notes'}
              </Label>
              <Textarea
                id="response"
                value={response}
                onChange={(e) => setResponse(e.target.value)}
                placeholder={
                  status === 'respond' ? 'Enter your response to the customer...' :
                  status === 'escalate' ? 'Add notes for the specialist...' :
                  'Describe how this was resolved...'
                }
                className="min-h-[120px] resize-none mt-1"
                required
              />
            </div>

            {status === 'respond' && (
              <div className="bg-amber-50 p-3 rounded border border-amber-200">
                <div className="flex items-center gap-2 mb-2">
                  <User className="h-4 w-4 text-amber-600" />
                  <span className="text-sm font-medium text-amber-800">Human Touch Tips</span>
                </div>
                <ul className="text-xs text-amber-700 space-y-1">
                  <li>• Use the customer's name to personalize the response</li>
                  <li>• Show empathy and understanding of their situation</li>
                  <li>• Provide clear next steps and timelines</li>
                  <li>• Offer additional ways to contact you if needed</li>
                </ul>
              </div>
            )}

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
                disabled={isSubmitting || !response.trim()}
                className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
              >
                {isSubmitting ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-2 border-white border-t-transparent mr-2" />
                    Processing...
                  </>
                ) : (
                  <>
                    {status === 'respond' ? <Send className="h-4 w-4 mr-2" /> :
                     status === 'escalate' ? <Clock className="h-4 w-4 mr-2" /> :
                     <CheckCircle className="h-4 w-4 mr-2" />}
                    {status === 'respond' ? 'Send Response' :
                     status === 'escalate' ? 'Escalate' :
                     'Mark Resolved'}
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