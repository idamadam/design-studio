/**
 * Timeline types for prototype navigation
 */

export interface TimelineMoment {
  id: string;
  title: string;
  description?: string;
  state?: Record<string, unknown>;
  trigger?: {
    type: 'click' | 'submit' | 'load' | 'input' | 'change';
    selector?: string;
    description?: string;
  };
}

export interface TimelineData {
  moments: TimelineMoment[];
}

export type TimelineMessageType = 
  | 'TIMELINE_NAVIGATE_TO_MOMENT'
  | 'TIMELINE_MOMENT_REACHED' 
  | 'TIMELINE_REQUEST_DATA'
  | 'TIMELINE_DATA_RESPONSE'
  | 'TIMELINE_STATE_UPDATE';

export interface TimelineMessage {
  type: TimelineMessageType;
  payload: {
    momentId?: string;
    momentIndex?: number;
    moments?: TimelineMoment[];
    state?: Record<string, unknown>;
    currentMoment?: TimelineMoment;
  };
}

export interface TimelineMessagePayload {
  momentId?: string;
  momentIndex?: number;
  moments?: TimelineMoment[];
  state?: Record<string, unknown>;
  currentMoment?: TimelineMoment;
}

export interface PublicPrototypeData {
  files?: Record<string, string>;
  compiled_js?: string;
  compiled_css?: string;
  design_system?: string;
}