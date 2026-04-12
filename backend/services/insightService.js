const generateSuggestions = (totalTime, focusedTime, distractedTime) => {
  const suggestions = [];
  
  if (totalTime === 0) {
      return ["Start a new tracking session to get insights!"];
  }

  const focusRatio = focusedTime / totalTime;
  
  if (focusRatio > 0.8) {
    suggestions.push("Great job! You are highly focused today.");
    suggestions.push("Make sure to take a 5-minute break to rest your eyes.");
  } else if (focusRatio < 0.4) {
    suggestions.push("High distraction detected. Consider closing non-essential tabs.");
    suggestions.push("Try a 25-minute Pomodoro focus session.");
  } else {
    suggestions.push("You're doing okay, but there's room for improved focus.");
    suggestions.push("Reduce time on distracting websites like social media.");
  }

  return suggestions;
};

module.exports = { generateSuggestions };
