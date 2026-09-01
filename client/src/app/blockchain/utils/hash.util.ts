export interface HashableActivityData {
  userId: string;
  type: string;
  description: string;
  timestamp: string;
  duration: number;
  intensity?: number;
  previousHash: string;
}

export async function generateActivityHash(
  data: HashableActivityData
): Promise<string> {

  const intensityValue =
    data.intensity === undefined
      ? 'none'
      : data.intensity.toString();

  const content = [
    data.userId,
    data.type,
    data.description,
    data.timestamp,
    data.duration.toString(),
    intensityValue,
    data.previousHash
  ].join('|');

  const encodedData =
    new TextEncoder().encode(content);

  const hashBuffer =
    await crypto.subtle.digest(
      'SHA-256',
      encodedData
    );

  const hashArray =
    Array.from(new Uint8Array(hashBuffer));

  return hashArray
    .map(byte =>
      byte.toString(16).padStart(2, '0')
    )
    .join('');
}