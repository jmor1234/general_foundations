/**
 * Formats the current date and time in a human-readable format
 */
export function formatCurrentDateTime(): string {
  const date = new Date();
  return date.toLocaleString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short'
  });
} 