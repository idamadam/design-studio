"use client";

import { useState, useEffect } from "react";
import { Button } from "../../src/components/ui/button";
import { Input } from "../../src/components/ui/input";
import { Label } from "../../src/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../src/components/ui/select";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../src/components/ui/card";
import { Badge } from "../../src/components/ui/badge";
import { CheckCircle, Mail, User, Building } from "lucide-react";

interface FormData {
  name: string;
  email: string;
  company: string;
  role: string;
  message: string;
}

interface StarterFormProps {
  viewport?: 'mobile' | 'desktop' | 'large';
  activeState?: string | null;
  stateProps?: Record<string, any>;
}

export default function StarterFormPrototype({ viewport, activeState, stateProps }: StarterFormProps) {
  const [formData, setFormData] = useState<FormData>({
    name: "",
    email: "",
    company: "",
    role: "",
    message: ""
  });
  
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Determine if we're in mobile mode
  const isMobile = viewport === 'mobile';

  // State override system
  useEffect(() => {
    if (stateProps?.initialData !== undefined) {
      setFormData({ ...formData, ...stateProps.initialData });
    }
  }, [stateProps?.initialData]);

  useEffect(() => {
    if (stateProps?.forceSubmitting !== undefined) {
      setIsSubmitting(stateProps.forceSubmitting);
    }
  }, [stateProps?.forceSubmitting]);

  useEffect(() => {
    if (stateProps?.forceSuccess !== undefined) {
      setIsSubmitted(stateProps.forceSuccess);
    }
  }, [stateProps?.forceSuccess]);

  const handleInputChange = (field: keyof FormData, value: string) => {
    // Don't allow changes if form is controlled by state props
    if (stateProps?.initialData !== undefined) return;
    
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Don't submit if controlled by state props
    if (stateProps?.forceSubmitting !== undefined || stateProps?.forceSuccess !== undefined) {
      return;
    }
    
    setIsSubmitting(true);
    
    // Simulate API call
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    setIsSubmitting(false);
    setIsSubmitted(true);
    
    // Reset form after 3 seconds
    setTimeout(() => {
      setIsSubmitted(false);
      setFormData({
        name: "",
        email: "",
        company: "",
        role: "",
        message: ""
      });
    }, 3000);
  };

  const isFormValid = formData.name && formData.email && formData.company && formData.role;

  if (isSubmitted) {
    return (
      <div className={`w-full ${isMobile ? 'px-4 py-6' : 'max-w-2xl mx-auto px-6'}`}>
        <Card className="border-green-200 bg-green-50">
          <CardContent className={isMobile ? "pt-4 px-4" : "pt-6"}>
            <div className={`flex items-center ${isMobile ? 'flex-col text-center space-y-2' : 'space-x-3'}`}>
              <CheckCircle className={`h-8 w-8 text-green-600 ${isMobile ? 'mb-1' : ''}`} />
              <div>
                <h3 className="text-lg font-semibold text-green-800">Thank you!</h3>
                <p className="text-green-700">We'll be in touch soon.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={`w-full ${isMobile ? 'px-4 py-6' : 'max-w-2xl mx-auto px-6'}`}>
      <div className={isMobile ? "mb-6" : "mb-8"}>
        <h1 className={`font-bold text-neutral-900 mb-2 ${isMobile ? 'text-2xl' : 'text-3xl'}`}>
          Get Started
        </h1>
        <p className={`text-neutral-600 ${isMobile ? 'text-base' : 'text-lg'}`}>
          Fill out the form below and we'll get back to you within 24 hours.
        </p>
      </div>

      <Card className="border-neutral-200">
        <CardHeader className={isMobile ? "px-4 py-4" : "px-6 py-6"}>
          <CardTitle className={`flex items-center space-x-2 ${isMobile ? 'text-lg' : 'text-xl'}`}>
            <Mail className="h-5 w-5" />
            <span>Contact Information</span>
          </CardTitle>
          <CardDescription className={isMobile ? "text-sm" : "text-base"}>
            We'll use this information to get in touch with you about your project.
          </CardDescription>
        </CardHeader>
        
        <CardContent className={isMobile ? "px-4 pb-4" : "px-6 pb-6"}>
          <form onSubmit={handleSubmit} className={isMobile ? "space-y-4" : "space-y-6"}>
            {/* Name and Email - Stack on mobile, side by side on desktop */}
            <div className={isMobile ? "space-y-4" : "grid grid-cols-1 md:grid-cols-2 gap-4"}>
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm font-medium">
                  Full Name *
                </Label>
                <div className="relative">
                  <User className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                  <Input
                    id="name"
                    type="text"
                    placeholder="Enter your full name"
                    value={formData.name}
                    onChange={(e) => handleInputChange("name", e.target.value)}
                    className={`pl-10 ${isMobile ? 'h-12 text-base' : 'h-10'}`}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium">
                  Email Address *
                </Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="you@company.com"
                    value={formData.email}
                    onChange={(e) => handleInputChange("email", e.target.value)}
                    className={`pl-10 ${isMobile ? 'h-12 text-base' : 'h-10'}`}
                    required
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="company" className="text-sm font-medium">
                Company Name *
              </Label>
              <div className="relative">
                <Building className="absolute left-3 top-3 h-4 w-4 text-neutral-400" />
                <Input
                  id="company"
                  type="text"
                  placeholder="Your company name"
                  value={formData.company}
                  onChange={(e) => handleInputChange("company", e.target.value)}
                  className={`pl-10 ${isMobile ? 'h-12 text-base' : 'h-10'}`}
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="role" className="text-sm font-medium">
                Your Role *
              </Label>
              <Select value={formData.role} onValueChange={(value) => handleInputChange("role", value)}>
                <SelectTrigger className={isMobile ? 'h-12 text-base' : 'h-10'}>
                  <SelectValue placeholder="Select your role" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="designer">Designer</SelectItem>
                  <SelectItem value="developer">Developer</SelectItem>
                  <SelectItem value="product-manager">Product Manager</SelectItem>
                  <SelectItem value="founder">Founder</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="message" className="text-sm font-medium">
                Message (Optional)
              </Label>
              <textarea
                id="message"
                rows={isMobile ? 3 : 4}
                placeholder="Tell us about your project..."
                value={formData.message}
                onChange={(e) => handleInputChange("message", e.target.value)}
                className={`w-full px-3 py-2 border border-neutral-300 rounded-md focus:outline-none focus:ring-2 focus:ring-neutral-900 focus:border-transparent resize-none ${isMobile ? 'text-base' : ''}`}
              />
            </div>

            <div className={`flex items-center pt-4 ${isMobile ? 'flex-col space-y-3' : 'justify-between'}`}>
              <div className="flex items-center space-x-2">
                <Badge variant="secondary" className="text-xs">
                  {Object.values(formData).filter(Boolean).length}/5 fields completed
                </Badge>
              </div>
              
              <Button
                type="submit"
                disabled={!isFormValid || isSubmitting}
                className={`bg-neutral-900 hover:bg-neutral-800 text-white ${isMobile ? 'w-full h-12 text-base' : 'min-w-[120px]'}`}
              >
                {isSubmitting ? "Sending..." : "Send Message"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}