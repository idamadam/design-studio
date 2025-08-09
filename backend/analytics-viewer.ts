#!/usr/bin/env ts-node

import { SimpleDatabase } from './simple-database';

/**
 * Simple analytics viewer to verify LLM run tracking data collection
 * Run with: npx ts-node analytics-viewer.ts
 */
async function main() {
  const db = new SimpleDatabase(); // Will use DB_PATH env var if set
  
  try {
    // Get summary data via analytics methods  
    const allAnalytics = await db.getRunAnalytics(365); // Get all data for totals
    
    // Calculate totals from analytics data
    const totalRuns = allAnalytics.reduce((sum, day) => sum + day.total_runs, 0);
    const totalCost = allAnalytics.reduce((sum, day) => sum + day.daily_cost, 0);
    const successfulRuns = allAnalytics.reduce((sum, day) => sum + Math.round(day.total_runs * day.success_rate / 100), 0);
    const successRate = totalRuns > 0 ? ((successfulRuns / totalRuns) * 100) : 0;
    
    if (totalRuns === 0) {
      console.log('No prototype runs recorded yet');
      console.log('Create some prototypes to see analytics');
      return;
    }
    
    // Clean summary output
    console.log(`${totalRuns} runs • ${successRate.toFixed(1)}% success • $${totalCost.toFixed(3)} total cost`);
    
    // Recent activity (last 7 days)
    const analytics = await db.getRunAnalytics(7);
    if (analytics.length > 0) {
      console.log('\nRecent activity:');
      analytics.forEach((day) => {
        const date = new Date(day.day).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        console.log(`  ${date}  ${day.total_runs.toString().padStart(2)} runs  ${day.success_rate.toFixed(0).padStart(3)}%  $${day.daily_cost.toFixed(3)}`);
      });
    }
    
    // User activity (last 30 days)
    const userCosts = await db.getUserCosts(30);
    if (userCosts.length > 0) {
      console.log('\nUser activity:');
      userCosts.forEach(user => {
        const userId = user.user_id || '(no auth)';
        const lastActivity = new Date(user.last_activity).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        console.log(`  ${userId.padEnd(12)} ${user.total_runs.toString().padStart(2)} runs  $${user.total_cost.toFixed(3).padStart(5)}  last: ${lastActivity}`);
      });
    }
    
    // Show failures if any exist
    const failures = await db.getFailureAnalysis();
    if (failures.length > 0) {
      console.log('\nFailures:');
      failures.forEach(failure => {
        console.log(`  ${failure.error_type}: ${failure.failure_count} failures ($${failure.wasted_cost.toFixed(3)} wasted)`);
      });
    }
    
  } catch (error) {
    console.error('Error:', error instanceof Error ? error.message : 'Unknown error');
  } finally {
    db.close();
  }
}

if (require.main === module) {
  main().catch(console.error);
}