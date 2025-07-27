# Soon

Finish backend and get it working with good tests

- DONE: Complete the Claude stuff that didnt finish last night
- DONE: Simplify design notes, there's a lot in them at the moment. COuld it be condensed down into a a couple of bullet points or something. I could ask Claude for a good format for the notes considering it will be small text. After a new structure is suggested, the old ones can be manually rewritten by a subagent. the format will also needed be updated in .claude/commands folder too as well as claude.md
- DONE: I think the whole component of notes could just be shown in the right sidebar, above chat and simpler.
- DONE: Then we can have the whole left side view be removed and give even more realestate to the prototype.
- Consider a states view, where you can see the key states in the prototype.
-- You can click onto a specific state transition
-- you can restart the flow
-- there are more controls here probably.
- Prompt engineer and make it make the best looking designs,
- Allow customisation

# For Prod

## Phase 1: Foundation (High Priority)
- **Data architecture decision** - File-based vs database approach
- **Claude Code vs API evaluation** - Technical feasibility and cost analysis
- **Security audit** - Based on data architecture choice - file modification patterns, input validation, XSS prevention
- **Authentication system** - User management and access control

## Phase 2: User Experience (Medium Priority)  
- **Live-reloading implementation** - Essential for smooth UX
- **Error handling** - Graceful failures when generation fails
- **Prompt optimization** - Better design quality

## Phase 3: Advanced Features (Low Priority)
- **States view** - Advanced prototype interaction controls
- **Customization** - User preference settings

# Marketing
Post 30 days of prototypes, all made in x time using the product
Ask for user feedback for the next one

# Later
- Clean up the agent UI, do something cool there