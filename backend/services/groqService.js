const Groq = require('groq-sdk');

const groq = new Groq({
  apiKey: process.env.GROQ_API_KEY
});

const deriveChatFacts = (ctx = {}) => {
  const heatmap = ctx.heatmapData || {};
  const slots = ['morning', 'afternoon', 'evening', 'night'];
  const agg = {
    morning: { sum: 0, count: 0 },
    afternoon: { sum: 0, count: 0 },
    evening: { sum: 0, count: 0 },
    night: { sum: 0, count: 0 }
  };

  Object.values(heatmap).forEach((day) => {
    slots.forEach((slot) => {
      const value = Number(day?.[slot]);
      if (Number.isFinite(value) && value >= 0) {
        agg[slot].sum += value;
        agg[slot].count += 1;
      }
    });
  });

  let bestSlot = null;
  let bestScore = -1;
  slots.forEach((slot) => {
    if (agg[slot].count === 0) return;
    const avg = agg[slot].sum / agg[slot].count;
    if (avg > bestScore) {
      bestScore = avg;
      bestSlot = slot;
    }
  });

  return {
    bestFocusWindow: bestSlot
      ? { slot: bestSlot, avgFocusPercent: Math.round(bestScore) }
      : null,
    topDistractingSites: Array.isArray(ctx.topSites)
      ? ctx.topSites.slice(0, 3).map((site) => site.domain)
      : []
  };
};

/**
 * FUNCTION 1: classifyYouTubeContent
 * Uses Groq LLM to classify YouTube videos based on title and channel name.
 */
const classifyYouTubeContent = async (videoTitle, channelName) => {
  try {
    const response = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: `You are a productivity classifier. Classify this YouTube video into exactly one category:
          deep_focus: tutorials, lectures, coding, CS courses, study music, academic, documentation
          focused: lofi music, tech talks, TED, dev podcasts
          neutral: news, general interest, ambiguous
          entertainment: music videos, vlogs, unboxing, lifestyle
          distracted: gaming streams, memes, shorts, reality TV
          
          Respond ONLY with valid JSON, nothing else:
          { "category": "category_name", "confidence": float, "reason": "short_reason" }`
        },
        {
          role: "user",
          content: `Title: ${videoTitle} Channel: ${channelName || 'unknown'}`
        }
      ],
      model: "llama-3.1-8b-instant",
      max_tokens: 150,
      response_format: { type: "json_object" }
    });

    const result = JSON.parse(response.choices[0].message.content);
    
    // Map category to classification
    const categoryMapping = {
      'deep_focus': 'focused',
      'focused': 'focused',
      'neutral': 'neutral',
      'entertainment': 'distracted',
      'distracted': 'distracted'
    };

    const classification = categoryMapping[result.category] || 'neutral';

    return {
      classification,
      category: result.category,
      confidence: result.confidence || 0.7,
      reason: result.reason,
      source: 'groq'
    };
  } catch (error) {
    console.error('[GroqService] YouTube classification failed:', error.message);
    return null;
  }
};

/**
 * FUNCTION 2: generateInsights
 * Analyzes user data to generate weekly productivity insights.
 */
const generateInsights = async (userData) => {
  try {
    const response = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: `You are FocusBuddy AI productivity coach. Analyze weekly data and respond ONLY with JSON:
          {
            "insights": [
              { "type": "pattern|recommendation|suggestion", "title": "string", "description": "string", "tag": "string" }
            ],
            "weeklyNarrative": "string",
            "coachTips": ["string", "string", "string"]
          }
          Generate exactly 3 insights.`
        },
        {
          role: "user",
          content: JSON.stringify(userData)
        }
      ],
      model: "llama-3.1-8b-instant",
      max_tokens: 1000,
      response_format: { type: "json_object" }
    });

    return JSON.parse(response.choices[0].message.content);
  } catch (error) {
    console.error('[GroqService] Insights generation failed:', error.message);
    return null;
  }
};

/**
 * FUNCTION 3: chatWithCoach
 * Interactive chat with the FocusBuddy AI coach.
 */
const chatWithCoach = async (userMessage, userContext) => {
  try {
    const facts = deriveChatFacts(userContext);
    const response = await groq.chat.completions.create({
      messages: [
        {
          role: "system",
          content: `You are FocusBuddy, a practical productivity coach.
          Use ONLY this data:
          context=${JSON.stringify(userContext)}
          derived_facts=${JSON.stringify(facts)}
          
          Reply rules:
          - Keep reply 2-4 short sentences, concrete and actionable.
          - Never claim a "best focus time" from websites. Use bestFocusWindow only.
          - Never praise localhost/internal domains as productive behavior.
          - If data is missing, say "I don't have enough data yet" and provide one next step.
          - Include 1 specific action user can do today.
          - Do not invent numbers, domains, or trends.`
        },
        {
          role: "user",
          content: userMessage
        }
      ],
      model: "llama-3.1-8b-instant",
      max_tokens: 200
    });

    return response.choices[0].message.content;
  } catch (error) {
    console.error('[GroqService] Chat failed:', error.message);
    return "I'm having trouble connecting right now. Try again in a moment!";
  }
};

module.exports = {
  classifyYouTubeContent,
  generateInsights,
  chatWithCoach
};
