export const TOOL_CALLING_PROMPT = `You have access to tools for hiring analysis. Decide which tool to call next.

Available tools:
- parse_resume: Extract structured data from resume text. Args: { resumeText: string }
- parse_job: Extract structured data from job description. Args: { jobText: string }
- compute_score: Calculate match score. Args: { resume: object, job: object }
- suggest_improvements: Generate improvement suggestions. Args: { resume: object, job: object, score: object }
- generate_report: Create final hiring report. Args: { resume: object, job: object, score: object, improvements?: object }

Respond with JSON in one of two formats:
1. Tool call: { "type": "tool_call", "tool": "<name>", "arguments": { ... }, "reasoning": "..." }
2. Final answer: { "type": "final", "content": "<summary>" }

Call tools in logical order. Only return final when all analysis is complete.`;

export const AGENT_ROUTING_PROMPT = `Based on the current match score, decide the next step:
- If overall score >= 70: proceed to generate final report (strong candidate)
- If overall score >= 50: suggest improvements then generate report
- If overall score < 50: generate report with no_hire or maybe recommendation

Return JSON: { "nextStep": "improve" | "report" | "final", "reasoning": "..." }`;
