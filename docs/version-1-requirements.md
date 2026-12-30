# Version 1: CRM Frontend and Backend Requirements

## Purpose

Build Version 1 of a modern CRM application.

The goal of this CRM is to help manage B2B sales relationships, track companies and people, record communication history, manage follow-ups, and make sure no important prospect is missed.

The CRM should be simple, fast, and focused on daily sales activity.

The main workflow is:

```text
Company -> People -> Interaction -> Next Action -> Follow-up -> Opportunity
```

The primary purpose is:

```text
Help the user know who needs attention today and what action should be taken.
```

## Navigation Structure

Create a clean navigation system with these main sections:

1. Dashboard
2. Companies
3. People
4. Follow-ups
5. Opportunities
6. Activity

Keep the navigation simple and easy to understand.

## Design Style

Create a professional B2B SaaS-style interface.

Requirements:

- Clean and modern design
- Simple user experience
- Responsive design
- Desktop and mobile friendly
- Easy navigation
- Clear status indicators
- Good empty states
- Fast data entry experience

Avoid:

- Complex enterprise-style interfaces
- Too many options
- Unnecessary features
- Overloaded dashboards

The user should be able to complete common actions quickly.

## Dashboard

The dashboard is the most important screen.

It should immediately show the items below.

### Today's Actions

Show all tasks/follow-ups that need attention today.

Each item should show:

- Company name
- Person name
- Designation
- Required action
- Priority
- Due date
- Current status

Provide quick actions:

- Complete task
- Add note
- Record interaction
- Open contact

### Overdue Actions

Show follow-ups that were missed.

Display:

- Company
- Person
- Previous action
- Due date
- Priority

### Upcoming Actions

Show upcoming activities for the next few days.

### Recent Activity

Show recent CRM activities.

Examples:

- New company added
- New contact added
- Call logged
- Email logged
- Follow-up created
- Opportunity updated

### Opportunity Summary

Show basic sales pipeline information:

- Number of opportunities
- Current stage
- Estimated value
- Status

Keep it simple.

## Companies Module

Create company management functionality.

### Company List

Display:

- Company name
- Industry
- Location
- Number of contacts
- Active opportunities
- Next follow-up
- Last activity

Features:

- Search
- Filter
- Add company
- Edit company
- Archive company

### Company Details Page

Show the sections below.

#### Company Information

- Company name
- Website
- Industry
- Location
- Notes

#### People Associated With Company

Display:

- Name
- Designation
- Department
- Contact status
- Decision-making level
- Last contact
- Next action

#### Activity History

Show all interactions related to the company.

#### Follow-ups

Show pending and completed follow-ups.

#### Opportunities

Show related sales opportunities.

## People / Contacts Module

Manage all people connected with companies.

### People List

Display:

- Name
- Company
- Designation
- Phone
- Email
- Contact status
- Last interaction
- Next action

Features:

- Search
- Filter
- Add person
- Edit person
- Archive person

### Person Details Page

Show the sections below.

#### Contact Information

- Name
- Company
- Designation
- Phone
- WhatsApp number
- Email
- LinkedIn profile

#### Contact Classification

Decision level:

- Decision Maker
- Influencer
- User
- Procurement
- Unknown

Contact status:

- New
- Contacted
- Connected
- Interested
- Demo Scheduled
- Proposal Sent
- Negotiation
- Not Interested

#### Quick Actions

Buttons:

- Call
- WhatsApp
- Email
- LinkedIn

### Interaction Timeline

Show complete history.

Example:

```text
22 Aug:
Phone call completed

20 Aug:
LinkedIn message sent

18 Aug:
Connection accepted
```

Each interaction should include:

- Date
- Communication type
- Notes
- Outcome

## Interaction Management

Create a simple way to record communication.

The user should be able to log:

- Phone call
- WhatsApp conversation
- Email
- LinkedIn interaction
- Meeting
- Other

Interaction fields:

- Company
- Person
- Date
- Communication type
- Subject
- Notes
- Outcome

After recording an interaction, allow the user to create the next follow-up.

## Follow-up Module

This is a critical module.

Create follow-up management.

Each follow-up should contain:

- Company
- Person
- Action required
- Due date
- Priority
- Status
- Notes

Status:

- Pending
- Completed
- Cancelled

Priority:

- Low
- Medium
- High
- Urgent

Views:

- Today
- Overdue
- Upcoming
- Completed

Actions:

- Complete
- Edit
- Reschedule
- Open contact
- Record interaction

## Opportunity Module

Manage sales opportunities.

Opportunity fields:

- Company
- Main contact
- Product/service
- Deal value
- Currency
- Stage
- Probability
- Expected closing date
- Notes

Sales stages:

- Lead
- Qualified
- Contacted
- Interested
- Demo
- Proposal
- Negotiation
- Won
- Lost

Display:

- Company
- Contact
- Stage
- Value
- Probability
- Next action
- Last activity

## Search

Create a powerful but simple search.

Search should work across:

- Companies
- People
- Email
- Phone
- Designation
- Location

The user should quickly find any prospect.

## Sales Workflow Support

The CRM should support this type of workflow:

1. Find company
2. Add company
3. Add decision makers
4. Contact people
5. Record interaction
6. Create next follow-up
7. Track opportunity
8. Close deal

## Important Business Context

This CRM will mainly be used for B2B sales.

The user manages industrial software sales and needs to track:

- Companies
- Plant heads
- Maintenance managers
- Engineering heads
- Purchase contacts
- Decision makers

The CRM should make it easy to understand:

- Who has been contacted
- Who has not replied
- Who is the decision maker
- What action is pending
- Which opportunities are active

## Data Entry Experience

Adding information should be extremely quick.

Example: Add Company.

Company name is required.

Other fields are optional.

After creating a company, show options:

- Add person
- Create follow-up
- Add opportunity

Adding a person:

Required:

- Name
- Company

Optional:

- Designation
- Phone
- Email
- LinkedIn
- Notes

## Future Expansion Considerations

Do not build these now, but keep the design flexible for future additions:

- Email integration
- WhatsApp Business integration
- AI sales assistant
- Automatic follow-up suggestions
- Calendar integration
- Reports and analytics
- Team users
- Subscription system
