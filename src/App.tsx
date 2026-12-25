/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { 
  Play, Volume2, VolumeX, HelpCircle, Zap, Home, Wifi, Settings, Menu
} from 'lucide-react';

// --- Web Audio Sound Synthesizer ---
class SoundEffects {
  ctx: AudioContext | null = null;
  enabled: boolean = true;

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  playKick() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, this.ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.7, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.15);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  playPass() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(480, this.ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.4, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.1);
  }

  playWhistle() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(2400, this.ctx.currentTime);
    osc.frequency.setValueAtTime(2800, this.ctx.currentTime + 0.08);
    osc.frequency.setValueAtTime(2400, this.ctx.currentTime + 0.16);
    gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.3);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.3);
  }

  playEliminated() {
    if (!this.enabled) return;
    this.init();
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, this.ctx.currentTime);
    osc.frequency.linearRampToValueAtTime(80, this.ctx.currentTime + 0.4);
    gain.gain.setValueAtTime(0.6, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start();
    osc.stop(this.ctx.currentTime + 0.4);
  }
}

const sounds = new SoundEffects();

interface GamePlayer {
  mesh: THREE.Group;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  alive: boolean;
  name: string;
  isHuman: boolean;
}

export default function App() {
  const [screen, setScreen] = useState<'home' | 'lobby' | 'game' | 'rules'>('home');
  const [gameMode, setGameMode] = useState<'single' | 'host' | 'join'>('single');
  const [myId, setMyId] = useState(0);
  const [roomCode] = useState('1234');
  const [soundEnabled, setSoundEnabled] = useState(true);
  
  // Lobby state
  const [names] = useState<string[]>(['YOU', 'Tawanda', 'Blessing', 'Kuda', 'Tinashe', 'Rudo']);
  const [connected, setConnected] = useState<boolean[]>([true, false, false, false, false, false]);
  const colors = [0x2196f3, 0xffffff, 0xffeb3b, 0x9c27b0, 0xff9800, 0x00bcd4];

  // Game HUD state
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [passes, setPasses] = useState(0);
  const [aliveCount, setAliveCount] = useState(6);
  const [markerName, setMarkerName] = useState('Tawanda');
  const [gameMsg, setGameMsg] = useState('Keep passing! Don\'t let Tawanda get the ball!');
  const [isGameOver, setIsGameOver] = useState(false);
  const [winnerName, setWinnerName] = useState('');

  // Analog Joystick state
  const [stickPos, setStickPos] = useState({ x: 0, y: 0 });
  const stickRef = useRef({ active: false, startX: 0, startY: 0, angle: 0, power: 0 });

  // Three.js engine ref
  const engineRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    players: GamePlayer[];
    ball: THREE.Mesh;
    ballPhysics: { moving: boolean; from: number; to: number; t: number; sx: number; sz: number; tx: number; tz: number };
    markerIdx: number;
    holderIdx: number;
    passes: number;
    alive: number;
    gameOver: boolean;
    myId: number;
    animId: number;
  } | null>(null);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    sounds.enabled = next;
    if (next) sounds.playWhistle();
  };

  useEffect(() => {
    if (screen === 'lobby') {
      const isHost = gameMode === 'host';
      setMyId(isHost ? 0 : 1);
      const conn = [true, false, false, false, false, false];
      if (!isHost) conn[1] = true;
      setConnected(conn);

      let i = isHost ? 1 : 2;
      const iv = setInterval(() => {
        if (i < 6) {
          conn[i] = true;
          setConnected([...conn]);
          i++;
        } else {
          clearInterval(iv);
        }
      }, 1000);
      return () => clearInterval(iv);
    }
  }, [screen, gameMode]);

  const startGameSession = (mode: 'single' | 'host' | 'join') => {
    setGameMode(mode);
    setScreen('game');
    sounds.playWhistle();
  };

  // Initialize 3D Scene with Mabvuku Street Football Look
  useEffect(() => {
    if (screen !== 'game') return;
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a3a1e);
    scene.fog = new THREE.FogExp2(0x1a3a1e, 0.012);

    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 1000);
    camera.position.set(0, 22, 22);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xfffaed, 1.4);
    dirLight.position.set(15, 30, 15);
    dirLight.castShadow = true;
    scene.add(dirLight);

    // Ground Pitch
    const groundGeo = new THREE.PlaneGeometry(36, 36);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.85 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Square Pitch Boundary Lines
    const squareSize = 20;
    const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, linewidth: 3 });
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-squareSize/2, 0.05, -squareSize/2),
      new THREE.Vector3(squareSize/2, 0.05, -squareSize/2),
      new THREE.Vector3(squareSize/2, 0.05, squareSize/2),
      new THREE.Vector3(-squareSize/2, 0.05, squareSize/2),
      new THREE.Vector3(-squareSize/2, 0.05, -squareSize/2),
    ]);
    const squareLines = new THREE.Line(lineGeo, lineMat);
    scene.add(squareLines);

    // Ball
    const ballGeo = new THREE.SphereGeometry(0.5, 32, 32);
    const ballMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
    const ball = new THREE.Mesh(ballGeo, ballMat);
    ball.castShadow = true;
    scene.add(ball);

    // Voxel Blocky Player Avatar Generator
    const createPlayerAvatar = (colorHex: number, isMarker: boolean) => {
      const group = new THREE.Group();
      const jerseyColor = isMarker ? 0xd50000 : colorHex;

      // Torso
      const torsoGeo = new THREE.BoxGeometry(0.7, 0.9, 0.4);
      const torsoMat = new THREE.MeshStandardMaterial({ color: jerseyColor });
      const torso = new THREE.Mesh(torsoGeo, torsoMat);
      torso.position.y = 0.9;
      torso.castShadow = true;
      group.add(torso);

      // Head
      const headGeo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
      const headMat = new THREE.MeshStandardMaterial({ color: 0x8d5524 });
      const head = new THREE.Mesh(headGeo, headMat);
      head.position.y = 1.65;
      head.castShadow = true;
      group.add(head);

      // Legs
      const legGeo = new THREE.BoxGeometry(0.28, 0.7, 0.28);
      const legMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
      const leftLeg = new THREE.Mesh(legGeo, legMat);
      leftLeg.position.set(-0.18, 0.35, 0);
      group.add(leftLeg);

      const rightLeg = new THREE.Mesh(legGeo, legMat);
      rightLeg.position.set(0.18, 0.35, 0);
      group.add(rightLeg);

      return group;
    };

    const initialPositions = [
      { x: 0, z: squareSize/2 - 2 },     // Bottom Center (You)
      { x: 0, z: 0 },                     // Center (Marker - Tawanda)
      { x: -squareSize/2 + 2, z: -squareSize/2 + 2 }, // Top-left (Blessing)
      { x: squareSize/2 - 2, z: -squareSize/2 + 2 },  // Top-right (Rudo)
      { x: -squareSize/2 + 2, z: squareSize/2 - 2 },  // Bottom-left (Kuda)
      { x: squareSize/2 - 2, z: squareSize/2 - 2 },  // Bottom-right (Tinashe)
    ];

    const players: GamePlayer[] = initialPositions.map((pos, idx) => {
      const isMarker = idx === 1;
      const mesh = createPlayerAvatar(colors[idx], isMarker);
      mesh.position.set(pos.x, 0, pos.z);
      scene.add(mesh);

      return {
        mesh,
        x: pos.x,
        z: pos.z,
        homeX: pos.x,
        homeZ: pos.z,
        alive: true,
        name: idx === (gameMode === 'single' ? 0 : myId) ? 'YOU' : names[idx],
        isHuman: gameMode === 'single' ? idx === 0 : connected[idx]
      };
    });

    const engine = {
      scene,
      camera,
      renderer,
      players,
      ball,
      ballPhysics: { moving: false, from: 0, to: 0, t: 0, sx: 0, sz: 0, tx: 0, tz: 0 },
      markerIdx: 1,
      holderIdx: 0,
      passes: 0,
      alive: 6,
      gameOver: false,
      myId,
      animId: 0
    };

    engineRef.current = engine;

    const aiTurnTrigger = () => {
      const g = engineRef.current;
      if (!g || g.gameOver || g.ballPhysics.moving) return;
      const holder = g.players[g.holderIdx];
      if (!holder || holder.isHuman) return;

      setTimeout(() => {
        if (!g || g.gameOver || g.ballPhysics.moving || g.players[g.holderIdx].isHuman) return;

        if (Math.random() < 0.12) {
          becomeMarker(g.holderIdx, `💥 ${holder.name} kicked OUT! They mark!`);
          return;
        }

        const validTargets = g.players
          .map((p, idx) => idx)
          .filter(idx => idx !== g.holderIdx && idx !== g.markerIdx && g.players[idx].alive);

        if (validTargets.length > 0) {
          const target = validTargets[Math.floor(Math.random() * validTargets.length)];
          passBallTo(target);
        }
      }, 900);
    };

    const passBallTo = (toIdx: number) => {
      const g = engineRef.current;
      if (!g || g.ballPhysics.moving || g.gameOver || toIdx === g.holderIdx || toIdx === g.markerIdx || !g.players[toIdx].alive) return;

      sounds.playPass();
      g.ballPhysics.moving = true;
      g.ballPhysics.from = g.holderIdx;
      g.ballPhysics.to = toIdx;
      g.ballPhysics.t = 0;
      g.ballPhysics.sx = g.players[g.holderIdx].x;
      g.ballPhysics.sz = g.players[g.holderIdx].z;
      g.ballPhysics.tx = g.players[toIdx].x;
      g.ballPhysics.tz = g.players[toIdx].z;
    };

    const becomeMarker = (newMarkerIdx: number, msg: string) => {
      const g = engineRef.current;
      if (!g) return;
      sounds.playWhistle();
      g.markerIdx = newMarkerIdx;
      g.passes = 0;
      setPasses(0);
      setMarkerName(g.players[newMarkerIdx].name);
      setGameMsg(msg);

      g.players.forEach((p, i) => {
        const torsoMesh = p.mesh.children[0] as THREE.Mesh;
        if (torsoMesh && torsoMesh.material) {
          (torsoMesh.material as THREE.MeshStandardMaterial).color.setHex(i === g.markerIdx ? 0xd50000 : colors[i]);
        }
        if (i !== g.markerIdx && p.alive) {
          p.x = p.homeX;
          p.z = p.homeZ;
        }
      });

      g.players[g.markerIdx].x = 0;
      g.players[g.markerIdx].z = 0;

      const safeHolder = g.players.findIndex((p, i) => p.alive && i !== g.markerIdx);
      g.holderIdx = safeHolder >= 0 ? safeHolder : 0;
      g.ballPhysics.moving = false;

      aiTurnTrigger();
    };

    const checkElimination = () => {
      const g = engineRef.current;
      if (!g || g.passes < 15) return;

      sounds.playEliminated();
      const outPlayer = g.players[g.markerIdx];
      outPlayer.alive = false;
      outPlayer.mesh.visible = false;
      g.alive--;
      setAliveCount(g.alive);

      if (g.alive <= 2) {
        g.gameOver = true;
        setIsGameOver(true);
        setWinnerName(outPlayer.name);
        setGameMsg(`🏆 ${outPlayer.name} ELIMINATED! GAME OVER!`);
        return;
      }

      const nextMarker = g.players.findIndex((p, i) => p.alive && i !== g.myId);
      g.passes = 0;
      setPasses(0);
      if (nextMarker >= 0) {
        g.markerIdx = nextMarker;
        setMarkerName(g.players[nextMarker].name);
        g.players[nextMarker].x = 0;
        g.players[nextMarker].z = 0;
      }
      g.holderIdx = g.myId;
      setGameMsg(`❌ 15 PASSES! ${outPlayer.name} ELIMINATED! ${g.alive} left!`);
    };

    (window as unknown as { _passAction: () => void })._passAction = () => {
      const g = engineRef.current;
      if (!g || g.gameOver || g.ballPhysics.moving || g.holderIdx !== g.myId) {
        setGameMsg('⚠️ Not your turn to pass!');
        return;
      }
      const valid = g.players.map((p, i) => i).filter(i => i !== g.myId && i !== g.markerIdx && g.players[i].alive);
      if (valid.length === 0) return;
      const target = valid[Math.floor(Math.random() * valid.length)];
      passBallTo(target);
    };

    (window as unknown as { _tackleAction: () => void })._tackleAction = () => {
      const g = engineRef.current;
      if (!g || g.gameOver) return;
      if (g.holderIdx === g.myId) {
        sounds.playKick();
        if (Math.random() < 0.45) {
          g.markerIdx = g.myId;
          setMarkerName('YOU');
          setGameMsg('💥 YOU kicked OUT! You are the Marker!');
          sounds.playWhistle();
        } else {
          g.passes++;
          setPasses(g.passes);
          setGameMsg(`🔥 Hard Pass Success! ${g.passes}/15`);
          checkElimination();
        }
      } else {
        sounds.playKick();
        setGameMsg('⚡ Hard Tackle executed!');
        const me = g.players[g.myId];
        const holderObj = g.players[g.holderIdx];
        if (Math.hypot(me.x - holderObj.x, me.z - holderObj.z) < 4) {
          becomeMarker(g.holderIdx, '🛡️ Successful Tackle! You intercepted!');
        }
      }
    };

    const animate = () => {
      const g = engineRef.current;
      if (!g) return;

      const me = g.players[g.myId];
      if (me && me.alive && !g.gameOver) {
        const { power, angle } = stickRef.current;
        if (power > 0.05) {
          const spd = 0.12 * power;
          me.x += Math.cos(angle) * spd;
          me.z += Math.sin(angle) * spd;

          me.x = Math.max(-squareSize/2 + 1, Math.min(squareSize/2 - 1, me.x));
          me.z = Math.max(-squareSize/2 + 1, Math.min(squareSize/2 - 1, me.z));
        }

        me.mesh.position.set(me.x, 0, me.z);

        if (g.holderIdx === g.myId && !g.ballPhysics.moving) {
          g.ball.position.set(me.x, 0.3, me.z + 0.6);
        }
      }

      g.players.forEach((p, idx) => {
        if (!p.alive || idx === g.myId) return;
        p.x += (p.homeX - p.x) * 0.04;
        p.z += (p.homeZ - p.z) * 0.04;

        if (idx === g.markerIdx && !g.ballPhysics.moving) {
          const holderObj = g.players[g.holderIdx];
          if (holderObj) {
            p.x += (holderObj.x - p.x) * 0.05;
            p.z += (holderObj.z - p.z) * 0.05;
          }
        }

        p.mesh.position.set(p.x, 0, p.z);

        if (idx === g.holderIdx && !g.ballPhysics.moving) {
          g.ball.position.set(p.x, 0.3, p.z + 0.6);
        }
      });

      if (g.ballPhysics.moving) {
        g.ballPhysics.t += 0.045;
        const curX = g.ballPhysics.sx + (g.ballPhysics.tx - g.ballPhysics.sx) * g.ballPhysics.t;
        const curZ = g.ballPhysics.sz + (g.ballPhysics.tz - g.ballPhysics.sz) * g.ballPhysics.t;
        const curY = Math.sin(g.ballPhysics.t * Math.PI) * 2.5;
        g.ball.position.set(curX, curY + 0.3, curZ);

        const markerObj = g.players[g.markerIdx];
        const dist = Math.hypot(markerObj.x - curX, markerObj.z - curZ);

        if (dist < 1.6 && g.ballPhysics.t > 0.3 && g.ballPhysics.t < 0.95) {
          g.ballPhysics.moving = false;
          becomeMarker(g.ballPhysics.from, `🚨 INTERCEPTED! ${g.players[g.ballPhysics.from].name} is now Marker!`);
        } else if (g.ballPhysics.t >= 1) {
          g.ballPhysics.moving = false;
          g.holderIdx = g.ballPhysics.to;
          g.passes++;
          setPasses(g.passes);
          sounds.playPass();
          setGameMsg(`✅ Pass ${g.passes}/15 - ${g.holderIdx === g.myId ? 'Your ball! Press PASS!' : g.players[g.holderIdx].name + '\'s turn'}`);
          checkElimination();
          aiTurnTrigger();
        }
      }

      renderer.render(scene, camera);
      g.animId = requestAnimationFrame(animate);
    };

    animate();

    const handleResize = () => {
      if (!container || !renderer || !camera) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(engine.animId);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
    };
  }, [screen, gameMode]);

  const handleStickStart = (clientX: number, clientY: number, rect: DOMRect) => {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const maxRadius = 45;
    const angle = Math.atan2(dy, dx);
    const power = Math.min(1, dist / maxRadius);

    stickRef.current = { active: true, startX: cx, startY: cy, angle, power };
    setStickPos({
      x: Math.cos(angle) * Math.min(maxRadius, dist),
      y: Math.sin(angle) * Math.min(maxRadius, dist)
    });
  };

  const handleStickMove = (clientX: number, clientY: number) => {
    if (!stickRef.current.active) return;
    const cx = stickRef.current.startX;
    const cy = stickRef.current.startY;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const maxRadius = 45;
    const angle = Math.atan2(dy, dx);
    const power = Math.min(1, dist / maxRadius);

    stickRef.current.angle = angle;
    stickRef.current.power = power;

    setStickPos({
      x: Math.cos(angle) * Math.min(maxRadius, dist),
      y: Math.sin(angle) * Math.min(maxRadius, dist)
    });
  };

  const handleStickEnd = () => {
    stickRef.current = { active: false, startX: 0, startY: 0, angle: 0, power: 0 };
    setStickPos({ x: 0, y: 0 });
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-[#1b5e20] text-white select-none overflow-hidden font-sans">
      
      {/* Top Navbar */}
      <header className="bg-black/80 px-4 py-2.5 flex items-center justify-between border-b border-yellow-500/30 z-10 backdrop-blur-md">
        <div className="flex items-center space-x-2">
          <Menu className="w-5 h-5 text-yellow-400" />
          <div className="bg-yellow-500 text-black font-black px-2 py-0.5 rounded text-xs">🇿🇼 ZIM</div>
        </div>
        <div className="flex items-center space-x-3">
          <button onClick={toggleSound} className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition">
            {soundEnabled ? <Volume2 className="w-4 h-4 text-yellow-400" /> : <VolumeX className="w-4 h-4 text-red-400" />}
          </button>
          <button onClick={() => setScreen('rules')} className="p-1.5 rounded-full bg-white/10 hover:bg-white/20 transition">
            <Settings className="w-4 h-4 text-blue-400" />
          </button>
        </div>
      </header>

      {/* --- HOME SCREEN WITH REFERENCE IMAGE BACKGROUND --- */}
      {screen === 'home' && (
        <div 
          className="flex-1 flex flex-col justify-between p-6 text-center overflow-y-auto bg-cover bg-center relative"
          style={{ backgroundImage: `linear-gradient(rgba(0,0,0,0.65), rgba(0,0,0,0.85)), url('/public/assets/aistudio/IMG-20261225-WA0000_9e0a5441.webp')` }}
        >
          {/* Top Logo Card matching reference */}
          <div className="pt-2">
            <div className="inline-flex items-center space-x-2 bg-black/70 border border-yellow-500/50 px-4 py-2 rounded-2xl shadow-xl">
              <span className="text-xl">⚽</span>
              <div className="text-left">
                <h2 className="text-lg font-extrabold text-yellow-400 tracking-wider">SQUARE ELIMINATION</h2>
                <div className="text-[10px] text-gray-300">🇿🇼 HARARE MABVUKU STREET LEAGUE</div>
              </div>
            </div>
          </div>

          {/* Center / Bottom Buttons matching reference image */}
          <div className="max-w-md w-full mx-auto space-y-3 pb-6">
            <button 
              onClick={() => startGameSession('single')}
              className="w-full py-4 px-6 bg-gradient-to-r from-emerald-600 to-green-500 hover:from-emerald-500 hover:to-green-400 rounded-2xl font-black text-lg shadow-2xl flex items-center justify-center space-x-4 border-2 border-green-300 transition transform active:scale-95"
            >
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                <Play className="w-6 h-6 text-yellow-300 fill-yellow-300" />
              </div>
              <div className="text-left">
                <div className="text-lg">Single Player</div>
                <div className="text-xs text-green-100 font-normal">Train Solo</div>
              </div>
            </button>

            <button 
              onClick={() => setScreen('lobby')}
              className="w-full py-4 px-6 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 rounded-2xl font-black text-lg shadow-2xl flex items-center justify-center space-x-4 border-2 border-blue-300 transition transform active:scale-95"
            >
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center">
                <Wifi className="w-6 h-6 text-yellow-300" />
              </div>
              <div className="text-left">
                <div className="text-lg">Bluetooth Multiplayer</div>
                <div className="text-xs text-blue-100 font-normal">up to 6 players</div>
              </div>
            </button>
          </div>

          {/* Footer bar matching reference image */}
          <div className="text-xs text-yellow-300/90 font-bold tracking-widest flex items-center justify-center space-x-3 pb-2">
            <span>🇿🇼 ZIMBABWE STREET FOOTBALL STYLE</span>
            <span>•</span>
            <span>PASS • MOVE • SURVIVE</span>
          </div>
        </div>
      )}

      {/* --- LOBBY SCREEN --- */}
      {screen === 'lobby' && (
        <div 
          className="flex-1 flex flex-col items-center justify-center p-6 text-center overflow-y-auto bg-cover bg-center"
          style={{ backgroundImage: `linear-gradient(rgba(0,0,0,0.8), rgba(0,0,0,0.95)), url('/public/assets/aistudio/IMG-20261225-WA0000_9e0a5441.webp')` }}
        >
          <div className="max-w-md w-full bg-black/80 p-6 rounded-2xl border border-yellow-500/40 shadow-2xl backdrop-blur-md">
            <h3 className="text-2xl font-bold text-yellow-400 mb-1">📶 MULTIPLAYER LOBBY</h3>
            <p className="text-xs text-gray-300 mb-4">Room Code: {roomCode} - Ready for 6 Players</p>

            <div className="space-y-2 mb-6 text-left">
              {names.map((n, i) => (
                <div key={i} className="bg-black/50 p-2.5 rounded-xl flex items-center justify-between border border-white/10">
                  <div className="flex items-center space-x-3">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: `#${colors[i].toString(16)}` }}></span>
                    <span className="font-semibold text-sm">
                      {i + 1}. {i === myId ? 'YOU (This Phone)' : n}
                    </span>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded font-bold ${connected[i] ? 'bg-green-500/20 text-green-400 border border-green-500/40' : 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/40'}`}>
                    {connected[i] ? '✅ Connected' : '🤖 AI'}
                  </span>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <button 
                onClick={() => startGameSession(gameMode)}
                className="w-full py-3.5 bg-green-600 hover:bg-green-500 rounded-xl font-bold text-base shadow-lg transition"
              >
                ▶ START MATCH
              </button>
              <button 
                onClick={() => setScreen('home')}
                className="w-full py-3 bg-red-600/80 hover:bg-red-600 rounded-xl font-bold text-base transition"
              >
                Back to Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- RULES SCREEN --- */}
      {screen === 'rules' && (
        <div className="flex-1 flex flex-col items-center justify-center p-6 overflow-y-auto bg-black/90">
          <div className="max-w-md w-full bg-gray-900 p-6 rounded-2xl border border-yellow-500/40 shadow-xl text-left">
            <h3 className="text-2xl font-bold text-yellow-400 mb-3 text-center">📜 SQUARE RULES</h3>
            <ul className="space-y-2 text-xs md:text-sm text-gray-200 list-disc pl-5 mb-6">
              <li><b>Analog Joystick:</b> Move your 3D avatar freely across the pitch.</li>
              <li><b>PASS Button:</b> Pass the ball to an open teammate.</li>
              <li><b>TACKLE Button:</b> Tackle the ball carrier or kick hard when you have the ball.</li>
              <li><b>15 Passes:</b> Complete 15 passes without interception to eliminate the Marker.</li>
            </ul>
            <button 
              onClick={() => setScreen('home')}
              className="w-full py-3 bg-yellow-500 text-black hover:bg-yellow-400 rounded-xl font-bold text-base shadow-lg transition"
            >
              Got It! Back to Menu
            </button>
          </div>
        </div>
      )}

      {/* --- GAMEPLAY SCREEN --- */}
      {screen === 'game' && (
        <div className="flex-1 flex flex-col justify-between">
          
          {/* Top HUD matching reference image (Players 6 | Passes 0/15 | Marker Tawanda ZIM) */}
          <div className="bg-black/90 px-3 py-2 border-b border-yellow-500/30 text-xs flex items-center justify-between z-10">
            <div className="flex items-center space-x-3 bg-white/10 px-2.5 py-1 rounded-lg">
              <span>👥 Players: <b>{aliveCount}</b></span>
              <span>|</span>
              <span>⚽ Passes: <b className="text-yellow-400">{passes}/15</b></span>
            </div>
            <div className="flex items-center space-x-2 bg-red-950/60 border border-red-500/40 px-3 py-1 rounded-lg">
              <span className="text-red-400 font-bold">🎯 Marker: {markerName}</span>
              <span className="bg-yellow-500 text-black text-[10px] font-black px-1 rounded">🇿🇼</span>
            </div>
          </div>

          {/* Action Message Banner matching reference */}
          <div className="bg-yellow-500/20 text-yellow-300 py-1 px-3 text-center text-xs font-extrabold tracking-wide border-b border-yellow-500/30 z-10 animate-pulse">
            {gameMsg}
          </div>

          {/* 3D Three.js Viewport */}
          <div ref={containerRef} className="relative overflow-hidden bg-[#1a3a1e]" style={{ height: '52vh' }}>
            {/* Game Over Modal Overlay */}
            {isGameOver && (
              <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 text-center z-30">
                <div className="bg-gray-900 border-2 border-yellow-500 p-6 rounded-2xl max-w-sm w-full shadow-2xl">
                  <h3 className="text-2xl font-extrabold text-yellow-400 mb-2">🏆 CHAMPIONSHIP!</h3>
                  <p className="text-sm text-white mb-4">
                    {winnerName} was eliminated! Final survivors take the Mabvuku Street Cup!
                  </p>
                  <button 
                    onClick={() => setScreen('home')}
                    className="w-full py-3 bg-yellow-500 text-black font-bold rounded-xl hover:bg-yellow-400 transition"
                  >
                    🏠 Main Menu
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Analog Joystick & Action Buttons */}
          <div className="flex-1 bg-black/95 px-5 py-2 flex items-center justify-between border-t border-yellow-500/30 z-10">
            
            {/* Analog Joystick */}
            <div 
              className="relative w-32 h-32 bg-gray-900/90 rounded-full border-2 border-yellow-500/40 flex items-center justify-center shadow-2xl touch-none cursor-pointer"
              onMouseDown={(e) => handleStickStart(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect())}
              onMouseMove={(e) => { if (e.buttons === 1) handleStickMove(e.clientX, e.clientY); }}
              onMouseUp={handleStickEnd}
              onMouseLeave={handleStickEnd}
              onTouchStart={(e) => handleStickStart(e.touches[0].clientX, e.touches[0].clientY, e.currentTarget.getBoundingClientRect())}
              onTouchMove={(e) => handleStickMove(e.touches[0].clientX, e.touches[0].clientY)}
              onTouchEnd={handleStickEnd}
            >
              <div className="absolute text-[10px] text-yellow-400/50 font-bold uppercase tracking-widest pointer-events-none">3D STICK</div>
              <div 
                className="absolute w-12 h-12 bg-gradient-to-tr from-yellow-500 to-amber-300 rounded-full shadow-lg border-2 border-white/60 pointer-events-none transition-transform duration-75"
                style={{ transform: `translate(${stickPos.x}px, ${stickPos.y}px)` }}
              ></div>
            </div>

            {/* Center Menu Button */}
            <div className="flex flex-col items-center space-y-1">
              <button 
                onClick={() => setScreen('home')}
                className="p-2.5 bg-gray-800 hover:bg-gray-700 rounded-full text-yellow-400 border border-yellow-500/30 shadow transition"
              >
                <Home className="w-4 h-4" />
              </button>
              <span className="text-[10px] text-gray-400">MENU</span>
            </div>

            {/* Action Buttons (PASS & TACKLE) */}
            <div className="flex items-center space-x-3">
              <button 
                onClick={() => (window as unknown as { _passAction: () => void })._passAction()}
                className="w-16 h-16 bg-gradient-to-tr from-green-600 to-emerald-400 hover:from-green-500 hover:to-emerald-300 active:scale-95 rounded-full shadow-2xl flex flex-col items-center justify-center border-2 border-white/60 text-black font-black text-xs"
              >
                <span className="text-base">⚽</span>
                <span>PASS</span>
              </button>

              <button 
                onClick={() => (window as unknown as { _tackleAction: () => void })._tackleAction()}
                className="w-16 h-16 bg-gradient-to-tr from-red-600 to-orange-500 hover:from-red-500 hover:to-orange-400 active:scale-95 rounded-full shadow-2xl flex flex-col items-center justify-center border-2 border-white/60 text-white font-black text-xs"
              >
                <Zap className="w-4 h-4 text-yellow-300 fill-yellow-300" />
                <span>TACKLE</span>
              </button>
            </div>

          </div>

        </div>
      )}

    </div>
  );
}
