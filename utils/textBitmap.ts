import { CONFIG } from '../constants';

/**
 * Renders text (or Emojis) to an offscreen canvas and samples the pixels to create 
 * a cloud of 3D coordinates.
 * Features: Bounding Box detection, Auto-scaling to World Space, High-density sampling.
 */
export const generateTextCoordinates = (
  text: string, 
  particleCount: number
): Float32Array => {
  const width = 2048; // High res canvas
  const height = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });

  if (!ctx) return new Float32Array(particleCount * 3);

  // 1. Setup Canvas
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);
  
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  
  // 2. Dynamic Font Sizing & Selection
  const isEmoji = [...text].length <= 2;
  const charCount = text.length;

  // Optimized font sizes for fitting
  let fontSize = 250;
  if (isEmoji) fontSize = 600;       
  else if (charCount < 5) fontSize = 450;
  else if (charCount < 10) fontSize = 350;
  else if (charCount < 15) fontSize = 280;
  else if (charCount < 25) fontSize = 200;
  else fontSize = 150; // Smaller font for long sentences

  // Use distinct fonts for readability vs style
  const fontFamily = (charCount > 15) ? 'Inter' : CONFIG.FONT_FAMILY;
  ctx.font = `900 ${fontSize}px "${fontFamily}", "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
  
  // 3. Word Wrap
  const maxLineWidth = width * 0.85; // Use more width
  const words = text.split(' ');
  const lines: string[] = [];
  
  if (isEmoji) {
    lines.push(text);
  } else {
    let currentLine = words[0];
    for (let i = 1; i < words.length; i++) {
      const word = words[i];
      const testLine = currentLine + " " + word;
      const metrics = ctx.measureText(testLine);
      if (metrics.width < maxLineWidth) {
        currentLine = testLine;
      } else {
        lines.push(currentLine);
        currentLine = word;
      }
    }
    lines.push(currentLine);
  }

  // 4. Draw Text Centered
  const lineHeight = fontSize * 1.1;
  const totalTextHeight = lines.length * lineHeight;
  const startY = (height - totalTextHeight) / 2 + (lineHeight / 2);

  lines.forEach((line, index) => {
    ctx.fillText(line, width / 2, startY + (index * lineHeight));
  });

  // 5. Bounding Box Scan
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  
  let minX = width, maxX = 0, minY = height, maxY = 0;
  let hasPixels = false;

  // Scan with a stride
  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) {
      const alpha = data[(y * width + x) * 4 + 3];
      if (alpha > 50) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        hasPixels = true;
      }
    }
  }

  if (!hasPixels) return new Float32Array(particleCount * 3);

  // Add padding to bounds
  const padding = 20;
  minX = Math.max(0, minX - padding);
  maxX = Math.min(width, maxX + padding);
  minY = Math.max(0, minY - padding);
  maxY = Math.min(height, maxY + padding);

  const boxWidth = maxX - minX;
  const boxHeight = maxY - minY;
  const centerX = minX + boxWidth / 2;
  const centerY = minY + boxHeight / 2;

  // 6. High-Res Sampling & Mapping
  const targetPositions: number[] = [];
  // Use step=2 for high density sampling (lots of potential points)
  // This ensures the shape is well defined.
  const step = 2; 

  for (let y = minY; y < maxY; y += step) {
    for (let x = minX; x < maxX; x += step) {
      const index = (y * width + x) * 4;
      const alpha = data[index + 3];
      
      if (alpha > 80) { // Threshold
        // Center coordinates relative to the bounding box
        const rawX = x - centerX;
        const rawY = -(y - centerY); // Flip Y for 3D
        targetPositions.push(rawX, rawY, 0);
      }
    }
  }

  // 7. Scale to World Fit
  // Fit into a defined 3D box visible by camera
  // Camera Z = 12, FOV 60 -> Visible Height ~13.8, Width ~24.5 (16:9)
  // We expand limits to use more screen real estate.
  const MAX_WORLD_WIDTH = 24;  // Was 20
  const MAX_WORLD_HEIGHT = 14; // Was 10

  // Calculate strict scale to fit inside the box
  const scaleX = MAX_WORLD_WIDTH / boxWidth;
  const scaleY = MAX_WORLD_HEIGHT / boxHeight;
  let scale = Math.min(scaleX, scaleY);
  
  // Cap max scale so small words aren't absolutely massive
  scale = Math.min(scale, 0.20); 

  // 8. Distribute to Particles
  const output = new Float32Array(particleCount * 3);
  const numTargets = targetPositions.length / 3;
  
  // Determine how many particles we dedicate to the text vs background.
  // We want the text to be solid but not "blown out".
  // A good rule of thumb is ~2-3x coverage of pixels for the "Star Dust" look.
  const desiredTextParticles = Math.min(particleCount, numTargets * 2);
  
  // Create a randomized index array to avoid striping
  const indices = Array.from({length: particleCount}, (_, i) => i);
  // Fisher-Yates shuffle (simple version)
  for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  for (let i = 0; i < particleCount; i++) {
    const pIndex = indices[i];
    const i3 = pIndex * 3;

    if (i < desiredTextParticles) {
        // ASSIGN TO TEXT
        // We cycle through the targets
        const targetIdx = i % numTargets;
        output[i3] = targetPositions[targetIdx * 3] * scale;
        output[i3 + 1] = targetPositions[targetIdx * 3 + 1] * scale;
        output[i3 + 2] = 0; 
    } else {
        // ASSIGN TO SURROUNDING ENVIRONMENT (Background Stars)
        // Spread broadly to create context
        output[i3] = (Math.random() - 0.5) * 40;  // Wide X
        output[i3 + 1] = (Math.random() - 0.5) * 25; // Wide Y
        output[i3 + 2] = (Math.random() - 0.5) * 10 - 2; // Depth (slightly behind)
    }
  }
  
  return output;
};

export const generateSphereCoordinates = (count: number, radius: number): Float32Array => {
    const array = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
        const i3 = i * 3;
        const phi = Math.acos(-1 + (2 * i) / count);
        const theta = Math.sqrt(count * Math.PI) * phi;
        
        array[i3] = radius * Math.cos(theta) * Math.sin(phi);
        array[i3+1] = radius * Math.sin(theta) * Math.sin(phi);
        array[i3+2] = radius * Math.cos(phi);
    }
    return array;
}