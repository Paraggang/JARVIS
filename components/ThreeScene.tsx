import React, { useRef, useEffect, useMemo } from 'react';
import * as THREE from 'three';
// @ts-ignore - EffectComposer types are sometimes tricky in standard setup
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer';
// @ts-ignore
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass';
// @ts-ignore
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass';
// @ts-ignore
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass';

import { vertexShader, fragmentShader } from '../three/shaders';
import { generateSphereCoordinates, generateTextCoordinates } from '../utils/textBitmap.ts';
import { CONFIG } from '../constants';
import { AppState } from '../types';

interface ThreeSceneProps {
    appState: AppState;
    displayText: string;
    audioLevel: number; // 0.0 to 1.0
    sentiment?: 'neutral' | 'positive' | 'negative' | 'alert';
    hexColor?: string;
}

const COLORS = {
    neutral: new THREE.Color('#00d4ff'), // Cyan/Blue
    positive: new THREE.Color('#FFD700'), // Gold
    negative: new THREE.Color('#FF4500'), // Orange Red
    alert: new THREE.Color('#FF0000'),    // Red
};

const ThreeScene: React.FC<ThreeSceneProps> = ({ appState, displayText, audioLevel, sentiment, hexColor }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const particlesRef = useRef<THREE.Points | null>(null);
    const composerRef = useRef<EffectComposer | null>(null);
    const frameIdRef = useRef<number>(0);
    const uniformsRef = useRef<any>(null);
    const targetPosAttrRef = useRef<THREE.BufferAttribute | null>(null);
    
    // Ref to access the Afterimage pass dynamically
    const afterimagePassRef = useRef<any>(null);
    
    // Color Refs for smoothing
    const targetColorRef = useRef<THREE.Color>(COLORS.neutral);
    const currentColorRef = useRef<THREE.Color>(COLORS.neutral.clone());

    // Initialize Scene
    useEffect(() => {
        if (!containerRef.current) return;

        // 1. Setup
        const w = containerRef.current.clientWidth;
        const h = containerRef.current.clientHeight;

        const scene = new THREE.Scene();
        // Darker fog for deep space contrast
        scene.fog = new THREE.FogExp2(0x000000, 0.03);
        sceneRef.current = scene;

        const camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 100);
        camera.position.z = 12;
        cameraRef.current = camera;

        const renderer = new THREE.WebGLRenderer({ 
            antialias: false, 
            alpha: true,
            powerPreference: "high-performance"
        });
        renderer.setSize(w, h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        containerRef.current.appendChild(renderer.domElement);
        rendererRef.current = renderer;

        // 2. Particles
        const isMobile = w < 768;
        const count = isMobile ? CONFIG.PARTICLE_COUNT_MOBILE : CONFIG.PARTICLE_COUNT_DESKTOP;
        
        const geometry = new THREE.BufferGeometry();
        
        // Initial Sphere Positions
        const spherePos = generateSphereCoordinates(count, 4.0);
        geometry.setAttribute('position', new THREE.BufferAttribute(spherePos, 3));

        // Target Positions (initially same as sphere)
        const targetPos = new Float32Array(spherePos);
        const targetAttr = new THREE.BufferAttribute(targetPos, 3);
        geometry.setAttribute('aTargetPosition', targetAttr);
        targetPosAttrRef.current = targetAttr;

        // Randoms for variation
        const randoms = new Float32Array(count);
        for(let i=0; i<count; i++) randoms[i] = Math.random();
        geometry.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 1));

        // Material
        const uniforms = {
            uTime: { value: 0 },
            uMorphFactor: { value: 0 }, // 0=Sphere, 1=Text
            uAudioLevel: { value: 0 },
            uPixelRatio: { value: renderer.getPixelRatio() },
            uSize: { value: isMobile ? 6.0 : 5.0 }, // Base size (will be scaled in shader)
            uStartup: { value: 0 }, // 0 = clustered, 1 = expanded sphere
            uColorAccent: { value: new THREE.Color(COLORS.neutral) } // Init Color
        };
        uniformsRef.current = uniforms;

        const material = new THREE.ShaderMaterial({
            uniforms,
            vertexShader,
            fragmentShader,
            transparent: true,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        const points = new THREE.Points(geometry, material);
        scene.add(points);
        particlesRef.current = points;

        // 3. Post Processing (Bloom + Afterimage for trails)
        const renderScene = new RenderPass(scene, camera);
        
        // Afterimage (Trails)
        const afterimagePass = new AfterimagePass();
        afterimagePass.uniforms['damp'].value = 0.7; // Start subtle
        afterimagePassRef.current = afterimagePass;

        // Bloom
        // Lower strength to avoid white-out with dense particles
        const bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 1.5, 0.4, 0.85);
        bloomPass.threshold = 0.2; 
        bloomPass.strength = 0.4;  
        bloomPass.radius = 0.5;

        const composer = new EffectComposer(renderer);
        composer.addPass(renderScene);
        composer.addPass(afterimagePass); // Apply trails before bloom
        composer.addPass(bloomPass);
        composerRef.current = composer;

        // 4. Animation Loop
        const clock = new THREE.Clock();
        let startupProgress = 0; // Local tween variable
        
        const animate = () => {
            frameIdRef.current = requestAnimationFrame(animate);
            const dt = clock.getDelta();
            const time = clock.getElapsedTime();

            if (uniformsRef.current) {
                uniformsRef.current.uTime.value = time;
                
                // Animate Startup
                // Slower startup (2.5s approx) to show off network formation
                if (startupProgress < 1.0) {
                    startupProgress += dt * 0.4; 
                    uniformsRef.current.uStartup.value = Math.min(startupProgress, 1.0);
                }
            }

            // Rotate sphere slowly when in idle
            if (points) {
                const isSphere = uniformsRef.current.uMorphFactor.value < 0.1;
                if (isSphere) {
                    points.rotation.y = time * 0.05; 
                    points.rotation.z = Math.sin(time * 0.1) * 0.05;
                } else {
                    // Stabilize rotation when showing text
                    points.rotation.y = THREE.MathUtils.lerp(points.rotation.y, 0, dt * 2);
                    points.rotation.z = THREE.MathUtils.lerp(points.rotation.z, 0, dt * 2);
                }
            }

            composer.render();
        };
        animate();

        // 5. Resize Handler
        const handleResize = () => {
            if (!containerRef.current || !camera || !renderer || !composer) return;
            const w = containerRef.current.clientWidth;
            const h = containerRef.current.clientHeight;
            
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            composer.setSize(w, h);
            if (uniformsRef.current) uniformsRef.current.uPixelRatio.value = renderer.getPixelRatio();
        };
        window.addEventListener('resize', handleResize);

        return () => {
            window.removeEventListener('resize', handleResize);
            cancelAnimationFrame(frameIdRef.current);
            renderer.dispose();
            geometry.dispose();
            // @ts-ignore
            material.dispose();
            if (containerRef.current) containerRef.current.removeChild(renderer.domElement);
        };
    }, []);

    // Ref to track desired morph target for the animation loop
    const targetMorphRef = useRef(0);

    // Update Uniforms & Targets based on Props
    useEffect(() => {
        if (!uniformsRef.current || !targetPosAttrRef.current || !particlesRef.current) return;

        // Handle Audio Level (Only visualize if LISTENING)
        const isActive = appState === AppState.LISTENING;
        const targetLevel = isActive ? audioLevel : 0;
        
        uniformsRef.current.uAudioLevel.value = targetLevel;
        
        // Handle Morph Target
        // 1.0 = Text, 0.0 = Sphere
        targetMorphRef.current = appState === AppState.SPEAKING ? 1.0 : 0.0;
        
        // Handle Color Adaptation
        // Priority: 1. IDLE/LISTENING default to Neutral
        // 2. Specific Hex Color from Response
        // 3. Sentiment Color
        if (appState === AppState.IDLE || appState === AppState.LISTENING) {
            targetColorRef.current = COLORS.neutral;
        } else if (hexColor) {
            targetColorRef.current.set(hexColor);
        } else if (sentiment && COLORS[sentiment]) {
            targetColorRef.current = COLORS[sentiment];
        } else {
             targetColorRef.current = COLORS.neutral;
        }

    }, [audioLevel, appState, sentiment, hexColor]);

    // Update Text/Shape Targets
    useEffect(() => {
        if (!targetPosAttrRef.current || !particlesRef.current) return;

        if (displayText && appState === AppState.SPEAKING) {
            const count = particlesRef.current.geometry.attributes.position.count;
            
            // This now handles both Text and Emojis (Animals/Planets) via the same generator
            // The generator auto-detects single characters and scales them up
            const textCoords = generateTextCoordinates(displayText, count);
            
            targetPosAttrRef.current.set(textCoords);
            targetPosAttrRef.current.needsUpdate = true;
        }
    }, [displayText, appState]);

    // Separate loop for smooth uniform updates and dynamic effects
    useEffect(() => {
        let active = true;
        let lastTime = performance.now();

        const tick = () => {
            if (!active) return;
            const now = performance.now();
            const dt = Math.min((now - lastTime) / 1000, 0.1);
            lastTime = now;

            if (uniformsRef.current) {
                // Smooth damping for Morph Factor
                const currentMorph = uniformsRef.current.uMorphFactor.value;
                const targetMorph = targetMorphRef.current;
                
                const nextMorph = THREE.MathUtils.damp(
                    currentMorph,
                    targetMorph,
                    2.0, 
                    dt
                );
                uniformsRef.current.uMorphFactor.value = nextMorph;

                // Color Smoothing
                currentColorRef.current.lerp(targetColorRef.current, dt * 2.0);
                uniformsRef.current.uColorAccent.value.copy(currentColorRef.current);

                // Dynamic Trails Logic
                if (afterimagePassRef.current) {
                    const dist = Math.abs(nextMorph - targetMorph);
                    const targetDamp = dist > 0.05 ? 0.88 : 0.65;
                    afterimagePassRef.current.uniforms['damp'].value = THREE.MathUtils.lerp(
                        afterimagePassRef.current.uniforms['damp'].value,
                        targetDamp,
                        dt * 3.0 
                    );
                }
            }
            requestAnimationFrame(tick);
        };
        tick();
        return () => { active = false; }
    }, []);

    return <div ref={containerRef} className="absolute inset-0 z-0" />;
};

export default React.memo(ThreeScene);