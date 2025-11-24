/**
 * Converts markdown-style formatting to React elements
 * Supports: **bold**, *italic*, • bullets
 */
export function formatText(text: string): React.ReactNode[] {
  if (!text) return [];

  const lines = text.split('\n');
  const elements: React.ReactNode[] = [];

  lines.forEach((line, lineIndex) => {
    if (!line.trim()) {
      elements.push(<br key={`br-${lineIndex}`} />);
      return;
    }

    const parts: React.ReactNode[] = [];
    let currentIndex = 0;
    let partKey = 0;

    // Parse bold (**text**)
    const boldRegex = /\*\*(.*?)\*\*/g;
    let match;
    let lastIndex = 0;

    const processItalics = (text: string, baseKey: string) => {
      const italicRegex = /\*(.*?)\*/g;
      const italicParts: React.ReactNode[] = [];
      let italicLastIndex = 0;
      let italicMatch;

      while ((italicMatch = italicRegex.exec(text)) !== null) {
        if (italicMatch.index > italicLastIndex) {
          italicParts.push(text.substring(italicLastIndex, italicMatch.index));
        }
        italicParts.push(<em key={`${baseKey}-italic-${italicMatch.index}`}>{italicMatch[1]}</em>);
        italicLastIndex = italicRegex.lastIndex;
      }

      if (italicLastIndex < text.length) {
        italicParts.push(text.substring(italicLastIndex));
      }

      return italicParts.length > 0 ? italicParts : text;
    };

    while ((match = boldRegex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        const beforeText = line.substring(lastIndex, match.index);
        parts.push(...(Array.isArray(processItalics(beforeText, `${lineIndex}-${partKey}`)) 
          ? processItalics(beforeText, `${lineIndex}-${partKey}`)
          : [processItalics(beforeText, `${lineIndex}-${partKey}`)]));
        partKey++;
      }
      parts.push(<strong key={`${lineIndex}-bold-${partKey}`}>{match[1]}</strong>);
      partKey++;
      lastIndex = boldRegex.lastIndex;
    }

    if (lastIndex < line.length) {
      const remainingText = line.substring(lastIndex);
      parts.push(...(Array.isArray(processItalics(remainingText, `${lineIndex}-${partKey}`))
        ? processItalics(remainingText, `${lineIndex}-${partKey}`)
        : [processItalics(remainingText, `${lineIndex}-${partKey}`)]));
    }

    // Wrap in div
    elements.push(
      <div key={`line-${lineIndex}`}>
        {parts.length > 0 ? parts : line}
      </div>
    );
  });

  return elements;
}

