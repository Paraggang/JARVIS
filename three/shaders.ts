export const vertexShader = `
uniform float uTime;
uniform float uMorphFactor; // 0.0 = Sphere, 1.0 = Text
uniform float uAudioLevel;  // 0.0 to 1.0
uniform float uPixelRatio;
uniform float uSize;
uniform float uStartup;     // 0.0 = Clustered/Network, 1.0 = Formed Sphere
uniform vec3 uColorAccent;  // Sentiment-based color

attribute vec3 aTargetPosition;
attribute float aRandom;

varying vec3 vColor;
varying float vAlpha;

// Simplex-like pseudo-random
float random(vec3 scale, float seed) {
    return fract(sin(dot(gl_Position.xyz + seed, scale)) * 43758.5453 + seed);
}

void main() {
    // 1. Calculate Sphere State (Idle)
    vec3 spherePos = position;
    
    // --- STARTUP NETWORK ANIMATION ---
    // Start collapsed in center, expand outward with a spiral twist
    // Cubic Ease Out for smooth settling
    float tStart = 1.0 - pow(1.0 - uStartup, 3.0); 
    
    // Initial clustered state with some noise
    vec3 clusterPos = spherePos * 0.05; 
    
    // Spiral Expansion
    float angle = length(spherePos) * 2.0 * (1.0 - tStart);
    float s = sin(angle);
    float c = cos(angle);
    mat2 rot = mat2(c, -s, s, c);
    
    // Apply rotation to XZ plane during expansion
    vec3 expandingPos = spherePos;
    expandingPos.xz = rot * expandingPos.xz;
    
    // Mix from Cluster -> Expanding Network -> Final Sphere
    spherePos = mix(clusterPos, expandingPos, tStart);


    // --- AUDIO VISUALIZATION (Ripples) ---
    if (uStartup > 0.8) {
        float breathe = sin(uTime * 1.5) * 0.03;
        float rippleFreq = 12.0;
        float rippleSpeed = 8.0;
        float ripple = sin(spherePos.y * rippleFreq - uTime * rippleSpeed);
        float pulseStart = uAudioLevel * 0.12;
        float rippleDepth = ripple * uAudioLevel * 0.08;
        float totalDisp = breathe + pulseStart + rippleDepth;
        
        // Only distort when in sphere mode
        float sphereState = 1.0 - smoothstep(0.0, 0.2, uMorphFactor);
        spherePos += normalize(position) * totalDisp * sphereState; // Use original 'position' for normal to avoid artifact
    }

    // 2. Calculate Text State
    vec3 textPos = aTargetPosition;
    
    // Check if this is a "Background Star" particle or "Text" particle
    // Text particles are usually near Z=0 (from generator), Background are scattered Z -5 to +5 or wider X/Y
    bool isBackground = (abs(textPos.z) > 1.0 || abs(textPos.x) > 13.0);

    // Subtle drift for text mode
    if (isBackground) {
        // Background stars drift slowly
        textPos.x += sin(uTime * 0.2 + aRandom * 10.0) * 0.2;
        textPos.y += cos(uTime * 0.15 + aRandom * 10.0) * 0.2;
    } else {
        // Text vibrates slightly with energy
        textPos.x += sin(uTime * 2.0 + textPos.y) * 0.01;
    }

    // 3. Mix positions
    float t = smoothstep(0.0, 1.0, uMorphFactor);
    vec3 finalPos = mix(spherePos, textPos, t);

    // 4. Project
    vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // 5. Size attenuation
    float depth = -mvPosition.z;
    float baseSize = 24.0; 
    float pointSize = uSize * uPixelRatio * (baseSize / depth); 
    
    // Audio Pulse effect on size
    pointSize *= (1.0 + uAudioLevel * 0.2);
    
    // TEXT MODE SIZING:
    // If it's a Text Particle: Shrink to make lines sharp (Star Dust)
    // If it's a Background Particle: Shrink even more to be faint stars
    if (t > 0.01) {
         if (isBackground) {
             pointSize *= mix(1.0, 0.4, t); // Background stars get smaller
         } else {
             pointSize *= mix(1.0, 0.6, t); // Text particles get sharper
         }
    }

    gl_PointSize = max(1.0, pointSize);

    // 6. Color / Alpha logic
    float brightness = 0.8 + uAudioLevel * 1.0;
    vec3 colorWhite = vec3(0.98, 0.98, 1.0);
    
    // Mix uColorAccent with White based on randomness for sparkle
    vec3 finalColor = mix(uColorAccent, colorWhite, aRandom * 0.5);

    // Sentiment Color Logic
    float toText = smoothstep(0.1, 0.8, uMorphFactor);
    
    if (toText > 0.0) {
        if (isBackground) {
            // Background stars revert to white/blueish, dim
            finalColor = mix(finalColor, vec3(0.6, 0.7, 0.9), toText);
            brightness *= 0.5; // Dim background
        } else {
            // Text particles go white-hot
            finalColor = mix(finalColor, colorWhite, toText * 0.8);
        }
    }
    
    vColor = finalColor * brightness;
    vAlpha = 1.0;
}
`;

export const fragmentShader = `
varying vec3 vColor;
varying float vAlpha;

void main() {
    vec2 coord = gl_PointCoord - vec2(0.5);
    float dist = length(coord) * 2.0; 
    
    if (dist > 1.0) discard;

    // Sharper particle for "Star" look
    float core = max(0.0, 1.0 - dist * 1.8); // Sharper core
    core = pow(core, 2.5); 

    float halo = max(0.0, 1.0 - dist);
    halo = pow(halo, 3.0) * 0.4;

    float alpha = core + halo;
    alpha = clamp(alpha, 0.0, 1.0);

    gl_FragColor = vec4(vColor, vAlpha * alpha);
}
`;