// Test file to verify message parsing works correctly
import { MessageParser } from './MessageParser';

// Test the TodoWrite message from your example
const todoMessage = `{"type":"assistant","message":{"id":"msg_01UucPTnGLszWL4rM4LeXCDk","type":"message","role":"assistant","model":"claude-sonnet-4-20250514","content":[{"type":"tool_use","id":"toolu_011R1cK3FZc7LTR9q6UyZ2iE","name":"TodoWrite","input":{"todos":[{"id":"1","content":"Generate concept ID and create directory structure","status":"pending","priority":"high"},{"id":"2","content":"Create AIFocusProvider context and types","status":"pending","priority":"high"},{"id":"3","content":"Build WithAIAttention wrapper component","status":"pending","priority":"high"},{"id":"4","content":"Create LoginForm with state-based styling","status":"pending","priority":"high"},{"id":"5","content":"Build ChatSidebar with message types","status":"pending","priority":"high"},{"id":"6","content":"Implement animation sequence logic","status":"pending","priority":"medium"},{"id":"7","content":"Create main prototype component","status":"pending","priority":"medium"},{"id":"8","content":"Update prototypes registry and routing","status":"pending","priority":"medium"},{"id":"9","content":"Create documentation and thumbnail","status":"pending","priority":"low"}]}}],"stop_reason":null,"stop_sequence":null,"usage":{"input_tokens":4,"cache_creation_input_tokens":17806,"cache_read_input_tokens":0,"output_tokens":486,"service_tier":"standard"}},"parent_tool_use_id":null,"session_id":"28d9eb5b-579f-4e4d-8602-ff9d4e52dd82"}`;

// Test the tool result message
const toolResultMessage = `{"type":"user","message":{"role":"user","content":[{"tool_use_id":"toolu_01WAvdsyaj233EbbreDdDSMc","type":"tool_result","content":"Todos have been modified successfully. Ensure that you continue to use the todo list to track your progress. Please proceed with the current tasks if applicable"}]},"parent_tool_use_id":null,"session_id":"28d9eb5b-579f-4e4d-8602-ff9d4e52dd82"}`;

export function testMessageParsing() {
  console.log('Testing Todo message parsing:');
  const parsedTodo = MessageParser.parseClaudeOutput(todoMessage, 'stdout');
  console.log('Parsed todo:', parsedTodo);
  
  console.log('\nTesting tool result parsing:');
  const parsedTool = MessageParser.parseClaudeOutput(toolResultMessage, 'stdout');
  console.log('Parsed tool:', parsedTool);
  
  return { parsedTodo, parsedTool };
}

// Export for potential runtime testing
if (typeof window !== 'undefined') {
  (window as any).testMessageParsing = testMessageParsing;
}