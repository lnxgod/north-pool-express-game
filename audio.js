// Instrumental arrangements and sound design for Game Changers AI. Instruments and
// environmental sounds use the local mixer. The crossing adds two recorded effects.
(() => {
  'use strict';

  // Public-domain melodies, rendered locally. Source scans and dates in
  // production/v12/carols.md. Each bar has a harmony followed by alternating
  // MIDI pitches and durations in sixteenths. Zero leaves room to breathe.
  // Gruber, Stille Nacht. Jappe (1905), p. 100. Transposed from C to D.
  const silentNight = [
    ['D',69,3,71,1,69,2,66,6], ['D',69,3,71,1,69,2,66,6],
    ['A',76,4,76,3,73,5], ['D',74,4,74,3,69,5],
    ['G',71,4,71,2,74,3,73,1,71,2], ['F',69,3,71,1,69,2,66,6],
    ['G',71,4,71,2,74,3,73,1,71,2], ['D',69,3,71,1,69,2,66,6],
    ['A',76,4,76,2,78,3,76,1,73,2], ['Bm',74,6,78,4,0,2],
    ['Da',74,3,69,1,66,2,69,3,67,2,64,1], ['D',62,10,0,2], [null]
  ];
  // The First Nowell. Bramley & Stainer, Christmas Carols New and Old,
  // no. 6 (c. 1878), pp. 12–13. Pickups belong to the preceding measure.
  const noelLine = [
    ['D',62,6,64,2,66,2,67,2], ['F',69,8,71,2,73,2],
    ['G',74,4,73,4,71,4], ['D',69,8,71,2,73,2],
    ['Bm',74,4,73,4,71,4], ['A',69,4,71,4,73,4],
    ['G',74,4,69,4,67,4], ['D',66,8,66,2,64,2]
  ];
  const firstNoel = [
    ['D',0,8,66,2,64,2], ...noelLine, ...noelLine,
    ['D',62,6,64,2,66,2,67,2], ['F',69,8,74,2,73,2],
    ['G',71,8,71,4], ['D',69,8,69,4],
    ['Bm',74,4,73,4,71,4], ['A',69,4,71,4,73,4],
    ['G',74,4,69,4,67,4], ['D',66,12], [null]
  ];
  const carols = [{bars:silentNight, bpm:68}, {bars:firstNoel, bpm:88}];
  const voicings = {
    D:[38,50,57,66], F:[42,50,57,62], A:[45,52,57,61],
    G:[43,50,55,59], Bm:[35,50,54,59], Da:[45,50,57,66]
  };
  // Keep carriage rhythm and air independent of the music's tempo.
  const scenes = {
    title:[56,.5,0], sleep:[42,.2,0], train:[53,.85,0], ticket:[66,.2,.8],
    cocoa:[85,.1,.75], ice:[88,1,1.2], workshop:[77,.1,0], gift:[46,.15,0],
    flight:[80,1.25,0], morning:[43,.08,0], end:[59,.3,0]
  };
  let music;

  let ctx, output, mix, noiseBuffer, waves, song, stream;
  let chapter = 'title', muted = false, paused = false;
  let background, dialogue, line, queuedLine = null;
  let narrationEnabled = true, request = 0;
  const decoded = new Map();
  const hz = note => 440 * 2 ** ((note - 69) / 12);
  const rand = (min, max) => min + Math.random() * (max - min);

  function gain(bus, amount) {
    const g = ctx.createGain();
    g.gain.value = amount;
    g.connect(bus);
    return g;
  }

  function setup() {
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return;
    // The game remains playable if a device has no audio output available.
    try { ctx = new Context(); } catch { return; }
    // Some browsers will not unlock Web Audio on a gamepad press. Retry
    // on a real gesture without restarting the score or changing mute.
    if (ctx.state === 'suspended') {
      const unlock = () => {
        if (!paused && ctx.state === 'suspended') ctx.resume().catch(() => {});
      };
      for (const event of ['pointerdown', 'pointerup', 'keydown']) {
        window.addEventListener(event, unlock, {capture:true, once:true});
      }
    }
    output = gain(ctx.destination, muted ? 0 : .88);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -11;
    limiter.knee.value = 8;
    limiter.ratio.value = 5;
    limiter.attack.value = .003;
    limiter.release.value = .22;
    limiter.connect(output);
    // Keep speech dry and duck both the score and its reverberation beneath it.
    // All sound still goes through the same limiter, mute and pause controls.
    dialogue = gain(limiter, 1);
    background = gain(limiter, 1);
    mix = gain(background, 1);

    function wave(partials) {
      return ctx.createPeriodicWave(new Float32Array(partials.length + 1), new Float32Array([0, ...partials]));
    }
    waves = {
      bow: wave([1, .38, .23, .14, .11, .074, .02, .041, .015, .018]),
      horn: wave([1, .54, .21, .09, .04, .02]),
      reed: wave([1, .08, .29, .035, .063, .014]),
      felt: wave([1, .25, .08, .05, .015])
    };
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
    const white = noiseBuffer.getChannelData(0);
    for (let i = 0; i < white.length; i++) white[i] = rand(-1, 1);

    // A stereo hall with a short predelay and a progressively darker tail.
    const hall = ctx.createConvolver();
    const ir = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * 2.25), ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = ir.getChannelData(c);
      let sample = 0;
      for (let i = Math.floor(.024 * ctx.sampleRate); i < data.length; i++) {
        const t = i / data.length;
        sample += (rand(-1, 1) - sample) * (.58 - .47 * t);
        data[i] = sample * (1 - t) ** 5;
      }
    }
    hall.buffer = ir;
    mix.connect(hall);
    hall.connect(gain(background, .26));
    setInterval(schedule, 65);
  }

  function envelope(src, bus, t, amp, length, attack, pan, hold = 0) {
    if (pan && ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      p.connect(bus);
      bus = p;
    }
    const g = gain(bus, 0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(amp, t + attack);
    if (hold > attack) g.gain.linearRampToValueAtTime(amp * .75, t + hold);
    g.gain.exponentialRampToValueAtTime(amp * .006, t + length - .004);
    g.gain.linearRampToValueAtTime(0, t + length);
    src.connect(g);
  }

  function tone(bus, t, f, amp, duration, attack = .003, pan = 0, shape = 'sine', hold = 0, target = f) {
    const o = ctx.createOscillator();
    if (waves[shape]) o.setPeriodicWave(waves[shape]);
    else o.type = shape;
    o.frequency.setValueAtTime(f, t);
    if (target !== f) o.frequency.exponentialRampToValueAtTime(target, t + duration * .7);
    envelope(o, bus, t, amp, duration, attack, pan, hold);
    o.start(t);
    o.stop(t + duration);
    return o;
  }

  function noise(t, center, q) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(center, t);
    src.connect(filter);
    src.start(t, rand(0, 3.9));
    return { src, filter };
  }

  function brush(bus, t, center, amp, duration, attack = .003, pan = 0, end = center, q = .86, hold = 0) {
    const { src, filter } = noise(t, center, q);
    filter.frequency.exponentialRampToValueAtTime(end, t + duration);
    envelope(filter, bus, t, amp, duration, attack, pan, hold);
    src.stop(t + duration);
  }

  function mallet(bus, t, f, volume, pan, decay = 1.8) {
    tone(bus, t, f, volume, decay, .007, pan, 'felt');
    tone(bus, t, f * 2.77, volume * .24, decay * .36, .002, pan);
    tone(bus, t, f * 4.11, volume * .065, decay * .18, .002, pan);
  }

  // A single transport runs across scene cuts. The brief band cue pauses
  // it rather than superimposing two tunes or restarting on every cut.
  function playCarol(m) {
    const { bars, bpm } = carols[m.piece];
    const row = bars[m.bar], chord = voicings[row[0]];
    const unit = 15 / bpm, t = m.at, bus = m.bus;
    if (chord && !m.step) {
      const length = 12 * unit;
      // A bowed low note and widely spaced inner voices leave room for speech.
      tone(bus, t, hz(chord[0]), .023, length + .4, .15, 0, 'horn', length * .71);
      for (let i=1; i<=3; i++) {
        const f = hz(chord[i]), pan = i===2 ? .39 : -.33;
        tone(bus, t + i*.017, f, .012, length+.48, .31, pan, 'bow', length*.7, f*1.001);
      }
    }
    if (chord && (m.step===4 || m.step===8)) {
      const i=m.step===4 ? 2 : 3;
      tone(bus, t+.012, hz(chord[i]), .017, 1.22, .024, i===2 ? -.29 : .3, 'felt');
    }
    let offset=0;
    for(let j=1; j<row.length; j+=2){
      const note=row[j], d=row[j+1]*unit;
      if(offset===m.step && note){
        const f=hz(note), volume=.048 * (.91+.09*Math.sin(Math.PI*(m.bar%4)/3));
        // Soft felt attack over a sustained, gently detuned wooden pipe.
        tone(bus,t,f,volume,d+.79,.018,-.11,'felt');
        tone(bus,t+.009,f*1.0014,volume*.53,d+.24,Math.min(.12,d*.6),.12,'reed',d*.78,f);
        tone(bus,t+.015,f*2.002,volume*.085,.61,.018,.23,'felt');
        break;
      }
      offset+=row[j+1];
    }
    m.at+=unit;
    if(++m.step===12){
      m.step=0;
      if(++m.bar===bars.length){m.bar=0;m.piece=(m.piece+1)%carols.length}
    }
  }

  function playBeat(s) {
    const { index, at, beat, bus, id, rails } = s;
    const bar = Math.floor(index / 6);
    const i = index % 6;
    const t = at + rand(0, .011);
    if (rails && !(i % 3)) {
      // Two axles cross the rail joint, first under our carriage, then
      // through the wall of the next. The rumble stays underneath the music.
      for (const offset of [0, .49]) {
        const p = offset ? .37 : -.32;
        const a = rails * (offset ? .65 : 1) * rand(.82, 1.12);
        const strike = t + beat * offset;
        tone(bus, strike, 121, a * .104, .164, .003, p, 'bow', 0, 52);
        tone(bus, strike, offset ? 287 : 246, a * .047, .118, .002, p, 'bow', 0, 179);
        brush(bus, strike, 930, a * .32, .151, .003, p, 240);
        brush(bus, strike, 2820, a * .089, .076, .002, p, 1050);
        if (!i && offset) brush(bus, strike + beat, 1280, a * .17, .081, .003, p, 470);
      }
    }
    if (id === 'train' && i === 0) {
      brush(bus, t, 1860, bar % 2 ? .038 : .09, beat * 5.6, .14, -.34, 500);
    }
    s.index++;
    s.at += beat;
  }

  function schedule() {
    if (!song || paused || ctx.state === 'closed') return;
    if (music && !band) {
      if (music.at < ctx.currentTime) music.at = ctx.currentTime + .018;
      while (music.at < ctx.currentTime + .25) playCarol(music);
    }
    if (song.at < ctx.currentTime) song.at = ctx.currentTime + .012;
    while (song.at < ctx.currentTime + .25) playBeat(song);
    if (stream) {
      // Only schedule the next few droplets. A quick tap can release the mug
      // without keeping four seconds of inaudible notes alive.
      stream.next = Math.max(stream.next, ctx.currentTime);
      while (stream.next < Math.min(ctx.currentTime + .25, stream.start + 4)) {
        const f = rand(210, 960) + (stream.next - stream.start) * 114;
        tone(stream.bus, stream.next, f, rand(.022, .057), .088, .004, rand(-.2, .2), 'sine', 0, f * 1.78);
        stream.next += rand(.017, .061);
      }
      if (ctx.currentTime > stream.start + 4.2) stream = null;
    }
  }

  // Keep the recorded band and game score on separate faders. Starting a
  // chapter cancels an outstanding decode from an earlier scene.
  let band=null,iceLast=-10,iceIndex=0;
  function soundtrack(name){
    if(!ctx)return;
    const t=ctx.currentTime;
    if(band?.source){
      band.volume.gain.setTargetAtTime(0,t,.058);
      band.source.stop(t+.36);
    }
    band=null;
    if(music)music.bus.gain.setTargetAtTime(window.remixClips?.[name]?0:1,t,.17);
    if(!name||!window.remixClips?.[name])return;
    const handle=band={name};
    decodeLine(window.remixClips[name]).then(buffer=>{
      if(band!==handle)return;
      const source=handle.source=ctx.createBufferSource();
      source.buffer=buffer;handle.volume=gain(mix,name==='credits'?.52:.13);
      source.connect(handle.volume);
      source.onended=()=>{
        if(band===handle&&name!=='credits')soundtrack(null);
        source.disconnect();handle.volume.disconnect();
      };
      source.start();
    }).catch(()=>{if(band===handle)soundtrack(null)});
  }
  function scene(id) {
    if (!Object.hasOwn(scenes, id)) return;
    chapter = id;
    if (!ctx || song?.id === id) return;
    const t = ctx.currentTime;
    stopPour(t);
    if (song) {
      song.bus.gain.setTargetAtTime(0, t, .15);
      song.loops.forEach(node => node.stop(t + 1));
    }
    const [tempo, wind, rails] = scenes[id];
    if(!music)music={bus:gain(mix,1),piece:0,bar:0,step:0,at:t+.16};
    const bus = gain(mix, 0);
    bus.gain.setTargetAtTime(1, t, .16);
    song = { id, bus, index: 0, at: t + .045, beat: 20 / tempo, rails, loops: [] };

    function air(center, amount, pan, speed) {
      const { src, filter } = noise(t, center, .8);
      const drift = ctx.createOscillator();
      drift.frequency.value = speed;
      drift.connect(gain(filter.frequency, center * .46));
      drift.start(t);
      const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      if (p.pan) p.pan.value = pan;
      filter.connect(p);
      p.connect(gain(bus, amount));
      song.loops.push(src, drift);
    }
    air(310, .095 * wind, -.5, .084);
    air(820, .038 * wind, .5, .127);
    if (rails) {
      air(108, .39 * rails, 0, .32);
      air(1200, .039 * rails, .2, .114);
    }
    if (id === 'train') air(98, .27, .2, .25);
    schedule();
  }

  function stopPour(t) {
    if (!stream) return;
    stream.bus.gain.setTargetAtTime(0, t, .032);
    stream = null;
  }

  // Speed controls the playback rate of the recorded locomotive loop.
  // Decode once, and do not start a delayed clip after leaving the crossing.
  let loco=null,splash=null;
  function engine(r){
    if(!ctx)return;
    if(!r){
      for(const clip of [loco,splash]){
        if(!clip?.source)continue;
        clip.vol.gain.setTargetAtTime(0,ctx.currentTime,.04);
        clip.source.stop(ctx.currentTime+.20);
      }
      loco=splash=null;
      return;
    }
    if(!loco){
      const handle=loco={};
      decodeLine(window.lakeClips.chuff).then(buffer=>{
        if(loco!==handle)return;
        const source=handle.source=ctx.createBufferSource();
        source.buffer=buffer;source.loop=true;
        handle.vol=gain(mix,0);
        source.connect(handle.vol);source.start();
      }).catch(()=>{});
      decodeLine(window.lakeClips.shatter).catch(()=>{});
    }
    if(!loco.source)return;
    const rate=r.card?Math.min(1.76,.39+.049*r.velocity+.05*r.throttle):.47+r.velocity*.042;
    const strength=r.stage==='drive'?Math.min(1,r.velocity*.25)*(.39+r.throttle*.36)*(r.rail?1:.63):0;
    if(Math.abs(rate-(loco.rate||0))>.008){
      loco.source.playbackRate.setTargetAtTime(rate,ctx.currentTime,.055);
      loco.rate=rate;
    }
    if(strength===0||Math.abs(strength-(loco.level||0))>.01){
      if(strength!==loco.level)loco.vol.gain.setTargetAtTime(strength,ctx.currentTime,.056);
      loco.level=strength;
    }
  }
  function effect(name) {
    if (!ctx || paused) return;
    const t = ctx.currentTime + .006;
    switch (name) {
      case 'shatter': {
        const handle=splash={};
        decodeLine(window.lakeClips.shatter).then(buffer=>{
          if(handle!==splash)return;
          const source=handle.source=ctx.createBufferSource();
          source.buffer=buffer;handle.vol=gain(mix,.72);source.connect(handle.vol);
          source.onended=()=>{
            if(splash===handle)splash=null;
            source.disconnect();handle.vol.disconnect();
          };
          source.start();
        }).catch(()=>{});
        break;
      }
      case 'click':
        tone(mix, t, 816, .043, .097, .002, 0, 'felt', 0, 642);
        brush(mix, t, 2430, .07, .046);
        break;
      case 'page':
        brush(mix, t, 840, .21, .34, .074, -.24, 3290);
        brush(mix, t + .103, 3200, .1, .39, .058, .31, 470);
        break;
      case 'lamp':
        tone(mix, t, 1620, .039, .16, .002, .16, 'reed');
        tone(mix, t + .058, 460, .106, .111, .002, .13, 'bow');
        brush(mix, t + .057, 3000, .21, .089);
        break;
      case 'whistle':
        // Uneven steam pipes take a moment to reach pressure.
        brush(mix, t, 1620, .15, 2.98, .22, -.32, 680, .66, 1.18);
        for (const f of [219, 275, 329, 372, 443, 619]) {
          const time = t + rand(.026, .105);
          const o = tone(mix, time, f * .83, f > 350 ? .046 : .078, 3.25, .22, -.18, 'horn', 1.56);
          o.frequency.exponentialRampToValueAtTime(f, time + .28);
          o.frequency.linearRampToValueAtTime(f * 1.009, time + .87);
          o.frequency.linearRampToValueAtTime(f * .973, time + 1.06);
          o.frequency.linearRampToValueAtTime(f * 1.006, time + 1.19);
          o.frequency.linearRampToValueAtTime(f * .996, time + 1.56);
          o.frequency.exponentialRampToValueAtTime(f * .86, time + 2.33);
        }
        break;
      case 'punch':
        brush(mix, t, 1240, .39, .13);
        tone(mix, t, 374, .11, .13, .002, 0, 'bow', 0, 81);
        brush(mix, t + .099, 3790, .19, .076);
        tone(mix, t + .096, 2120, .032, .245);
        break;
      case 'pour':
        stopPour(t);
        stream = { bus: gain(mix, 1), start: t, next: t + .06 };
        brush(stream.bus, t, 830, .113, 4.17, .11, -.08, 2200, 1.3, 3.93);
        brush(stream.bus, t, 3900, .042, 4.1, .21, .11, 1820, 1.1, 3.87);
        schedule();
        break;
      case 'stopPour':
        stopPour(t);
        break;
      case 'crank':
        for (let i = 0; i < 4; i++) {
          const at = t + i * .056;
          brush(mix, at, 1900 + i * 315, .16, .079, .002, -.18);
          tone(mix, at, 340 + i * 37, .064, .109, .003, .21, 'bow');
        }
        mallet(mix, t + .208, 1166, .034, .17, .62);
        break;
      case 'chime':
      case 'gold':
      case 'finish': {
        const final = name === 'finish';
        const notes = final ? [62, 69, 74, 78, 81, 88, 86] : name === 'gold' ? [81,86,90,93] : [81, 86];
        notes.forEach((n, i) => mallet(mix, t + i * (final ? .127 : .089), hz(n),
          final ? .109 : .076, -.3 + i * .1, final ? 2.83 : 1.34));
        break;
      }
      case 'shortWhistle':
      case 'motor':
      case 'crack': {
        const ice=name==='crack';
        if(ice&&t-iceLast<2.3)break;
        if(ice)iceLast=t;
        const clip=window.remixClips?.[ice?'iceTick':name==='shortWhistle'?'whistle':'motor'];
        if(clip)decodeLine(clip).then(buffer=>{
          const src=ctx.createBufferSource();
          src.buffer=buffer;
          const vol=gain(mix,ice?.39:name==='shortWhistle'?.65:.28);
          src.connect(vol);src.onended=()=>{src.disconnect();vol.disconnect()};
          if(ice){
            // Two distinct fractures, each fading before its cut point.
            src.playbackRate.value=.9+Math.random()*.18;
            src.start(0,iceIndex++%2?2.1:0,1.55);
          }else src.start();
        }).catch(()=>{});
        break;
      }
      case 'crash':
        tone(mix,t,142,.19,.87,.004,0,'bow',0,34);
        brush(mix,t,913,.38,.447,.003,-.17,66,.58);
        brush(mix,t+.023,265,.28,1.26,.079,.19,1456,.62);
        for(let k=0;k<10;k++) {
          const at=t+rand(.015,.355), pan=rand(-.68,.68);
          brush(mix,at,rand(1220,3460),.115,.127,.002,pan,347);
          mallet(mix,at,rand(361,1660),.024,pan,.54);
        }
        break;
      case 'wind':
        brush(mix,t,176,.279,1.13,.245,-.77,889,1.48,.43);
        brush(mix,t+.37,825,.132,1.12,.214,.75,245,1.12);
        tone(mix,t,630,.023,1.02,.345,-.41,'sine',.45,826);
        break;
      case 'boost':
        tone(mix,t,49,.135,.77,.011,0,'bow',.181,139);
        brush(mix,t,170,.32,.85,.04,-.38,2420,.59);
        brush(mix,t+.113,2011,.163,.88,.172,.41,184,.57);
        mallet(mix,t+.078,659,.053,.24,.47);
        break;
      case 'shield':
        brush(mix,t,2200,.26,.429,.009,.07,248);
        for(const p of [-1,1]) {
          tone(mix,t+.043,441+p*3,.095,.74,.056,p*.36,'felt',0,889);
          mallet(mix,t+.138,1140+p*5,.05,p*.4,.88);
        }
        break;
      case 'repair':
        [62,69,74,81].forEach((n,i)=>mallet(mix,t+.23+i*.11,hz(n),.095,-.44+i*.21,1.41));
        break;
      case 'fail':
        [62,57,54,47].forEach((n,i)=>{
          tone(mix,t+i*.174,hz(n),.099,1.38,.047,.21-i*.12,'horn');
          mallet(mix,t+i*.174,hz(n+12),.057,-.14,1.38);
        });
        break;
      case 'miss':
        tone(mix, t, 247, .088, .38, .014, -.18, 'felt', 0, 165);
        tone(mix, t + .095, 185, .068, .46, .014, .2, 'felt', 0, 123);
        break;
      case 'bell':
        // A small shell, a loose clapper, and a softer return stroke.
        for (const offset of [0, .212]) {
          const level = offset ? .57 : 1;
          brush(mix, t + offset, 5310, .102 * level, .106);
          [1174, 1180, 2181, 2754, 3160, 4610, 6572].forEach((f, i) => {
            tone(mix, t + offset, f, .093 * level / (i + 1), 4.6 / (1 + i * .27),
              .002, i % 2 ? .34 : -.34);
          });
        }
        break;
      case 'whoosh':
        brush(mix, t, 230, .31, 1.15, .34, -.43, 1470);
        brush(mix, t + .177, 1210, .16, 1.25, .31, .51, 186);
        break;
      case 'railTick':
        brush(mix,t,2110,.047,.081,.004,-.08,778);
        tone(mix,t,463,.026,.072,.002,.11,'felt',0,272);
        break;
      case 'snowStep':
        brush(mix,t,rand(190,280),.29,.23,.011,rand(-.19,.19),80);
        brush(mix,t+.027,rand(1480,2220),.151,.24,.013,0,930);
        tone(mix,t,81,.079,.11,.009,0,'felt',0,43);
        break;
      case 'step':
        tone(mix, t, rand(94, 132), .09, .19, .014, 0, 'felt', 0, 56);
        brush(mix, t, rand(700, 1330), .21, .27, .032, rand(-.15, .15), 380);
        break;
    }
  }

  function decodeLine(uri) {
    if (!decoded.has(uri)) {
      // Decode the embedded audio directly so a file:// copy needs no network.
      const encoded = atob(uri.slice(uri.indexOf(',') + 1));
      const bytes = new Uint8Array(encoded.length);
      for (let i = 0; i < bytes.length; i++) bytes[i] = encoded.charCodeAt(i);
      if (decoded.size >= 4) decoded.delete(decoded.keys().next().value);
      decoded.set(uri, ctx.decodeAudioData(bytes.buffer));
    }
    return decoded.get(uri);
  }

  async function speak(id) {
    // An earlier decode may finish after a skip, cancellation or new chapter.
    const ticket = ++request;
    queuedLine = null;
    if (line) {
      const now = ctx.currentTime;
      line.volume.gain.cancelScheduledValues(now);
      line.volume.gain.setTargetAtTime(0, now, .006);
      line.source.stop(now + .032);
      line = null;
      background.gain.setTargetAtTime(1, now, .16);
    }
    if (!narrationEnabled || id == null) return false;
    if (!ctx) {
      queuedLine = id;
      return false;
    }
    const uri = window.storyClips?.[id==='trackEnds'?'sip':id];
    if (typeof uri !== 'string' || !/^data:audio\/[^,]*;base64,/i.test(uri)) return false;
    let buffer;
    try {
      buffer = await decodeLine(uri);
    } catch {
      decoded.delete(uri);
      return false; // A missing or unsupported clip leaves the score playing.
    }
    if (ticket !== request) return false;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const volume = gain(dialogue, 0);
    source.connect(volume);
    line = { source, volume, start:ctx.currentTime + .035, id };
    source.onended = () => {
      source.disconnect();
      volume.disconnect();
      if (line?.source !== source) return;
      line = null;
      background.gain.setTargetAtTime(1, ctx.currentTime, .16);
    };
    const now = ctx.currentTime;
    background.gain.setTargetAtTime(.355, now, .03); // −9 dB
    volume.gain.setTargetAtTime(1, now + .035, .003);
    // The original narration has a half-second pause between the cocoa
    // line and the track ending. The mountain drive now separates them.
    if(id==='sip')source.start(line.start,0,2.68);
    else if(id==='trackEnds')source.start(line.start,2.68);
    else source.start(line.start);
    return true;
  }

  // Sample around the current syllable. The dry dialogue buffer excludes the
  // bells and score, and the audio clock follows a pause automatically.
  function articulation() {
    if (!line) return 0;
    const buffer = line.source.buffer;
    const data = buffer.getChannelData(0);
    const center = Math.round((ctx.currentTime - line.start + .02) * buffer.sampleRate);
    const radius = Math.round(.034 * buffer.sampleRate);
    let power = 0;
    for (let i = Math.max(0, center - radius); i < Math.min(data.length, center + radius); i+=4) {
      power += data[i]*data[i];
    }
    return Math.max(0, Math.min(1, (Math.sqrt(2*power/radius)-.012)*6.8));
  }

  function narration(value) {
    narrationEnabled = Boolean(value);
    if (!narrationEnabled) speak(null);
  }

  function start() {
    if (!ctx) setup();
    if (!ctx) return;
    if (!paused && ctx.state !== 'running') ctx.resume().catch(() => {});
    scene(chapter);
    if (queuedLine != null) speak(queuedLine);
  }

  function mute(value) {
    muted = Boolean(value);
    if (ctx) output.gain.setTargetAtTime(muted ? 0 : .88, ctx.currentTime, .014);
  }

  function pause(value) {
    paused = Boolean(value);
    if (!ctx) return;
    if (paused) {
      stopPour(ctx.currentTime);
      ctx.suspend().catch(() => {});
    } else ctx.resume().catch(() => {});
  }

  window.score = { start, scene, soundtrack, engine, effect, mute, pause, speak, narration, articulation,
    speaking:()=>line?.id||null };
})();
