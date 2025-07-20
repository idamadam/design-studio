"use client";

import { Clock, DollarSign, Hash, Zap } from "lucide-react";
import { MessageParser } from "./MessageParser";

interface MetadataBadgesProps {
  metadata: {
    duration_ms?: number;
    duration_api_ms?: number;
    total_cost_usd?: number;
    tokens?: {
      input: number;
      output: number;
      cache_creation?: number;
      cache_read?: number;
    };
    num_turns?: number;
    subtype?: "success" | "error";
    is_error?: boolean;
  };
  compact?: boolean;
}

export function MetadataBadges({ metadata, compact = false }: MetadataBadgesProps) {
  const badges = [];

  // Duration badge
  if (metadata.duration_ms) {
    badges.push({
      key: 'duration',
      icon: Clock,
      label: MessageParser.formatDuration(metadata.duration_ms),
      color: 'text-blue-600 bg-blue-50',
      title: `Total: ${MessageParser.formatDuration(metadata.duration_ms)}${metadata.duration_api_ms ? ` • API: ${MessageParser.formatDuration(metadata.duration_api_ms)}` : ''}`
    });
  }

  // Cost badge
  if (metadata.total_cost_usd !== undefined) {
    badges.push({
      key: 'cost',
      icon: DollarSign,
      label: MessageParser.formatCost(metadata.total_cost_usd),
      color: 'text-green-600 bg-green-50',
      title: `Total cost: ${MessageParser.formatCost(metadata.total_cost_usd)}`
    });
  }

  // Tokens badge
  if (metadata.tokens) {
    badges.push({
      key: 'tokens',
      icon: Hash,
      label: MessageParser.formatTokens(metadata.tokens),
      color: 'text-purple-600 bg-purple-50',
      title: `Token usage: ${MessageParser.formatTokens(metadata.tokens)}`
    });
  }

  // Turn count badge
  if (metadata.num_turns) {
    badges.push({
      key: 'turns',
      icon: Zap,
      label: `${metadata.num_turns} turns`,
      color: 'text-orange-600 bg-orange-50',
      title: `Conversation turns: ${metadata.num_turns}`
    });
  }

  if (badges.length === 0) return null;

  return (
    <div className={`flex flex-wrap gap-1 ${compact ? 'text-xs' : 'text-xs'}`}>
      {badges.map(({ key, icon: Icon, label, color, title }) => (
        <div
          key={key}
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md border ${color} ${compact ? 'h-5' : 'h-6'}`}
          title={title}
        >
          <Icon className={`${compact ? 'w-3 h-3' : 'w-3 h-3'} flex-shrink-0`} />
          <span className="font-medium whitespace-nowrap">{label}</span>
        </div>
      ))}
    </div>
  );
}