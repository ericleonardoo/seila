// --- Configuration & State ---
const state = {
    apiKey: localStorage.getItem('gemini_api_key') || 'AIzaSyApBw58KpVfto_ro_dBZockIWZZKEon3L8',
    chatHistory: [],
    garage: JSON.parse(localStorage.getItem('virtual_garage') || '[]'),
    modelName: 'gemini-2.5-pro', // Updated as per user request
    persona: 'specialist',
    settings: JSON.parse(localStorage.getItem('app_settings') || '{"sound": true, "anim": true}'),
    currentView: 'chat-view',
    matchDeck: [],
    imageBase64: null,
    showroom: {
        scene: null, camera: null, renderer: null, car: null, controls: null, autoRotate: true, lightsOn: false
    }
};

// --- DOM Elements ---
const el = {
    landing: document.getElementById('landing-page'),
    appWrapper: document.getElementById('app-wrapper'),
    startBtn: document.getElementById('start-experience-btn'),
    sidebar: document.getElementById('sidebar'),
    views: document.querySelectorAll('.view-container'),
    navBtns: document.querySelectorAll('.nav-btn'),
    msgs: document.getElementById('messages-container'),
    input: document.getElementById('user-input'),
    sendBtn: document.getElementById('send-btn'),
    micBtn: document.getElementById('mic-btn'),
    garageGrid: document.getElementById('garage-grid'),
    matchStack: document.getElementById('match-stack'),
    contextTitle: document.getElementById('context-title'),
    apiKeyInput: document.getElementById('api-key-input'),
    saveKeyBtn: document.getElementById('save-key-btn'),
    personaBtns: document.querySelectorAll('.persona-btn'),
    toastContainer: document.getElementById('toast-container'),
    matchLike: document.getElementById('match-like'),
    matchDislike: document.getElementById('match-dislike'),
    matchInfo: document.getElementById('match-info'),
    attachBtn: document.getElementById('attach-btn'),
    imageInput: document.getElementById('image-input'),
    imagePreview: document.getElementById('image-preview-area'),
    // Showroom
    showroomContainer: document.getElementById('showroom-canvas-container'),
    colorBtns: document.querySelectorAll('.color-btn'),
    toggleLightsBtn: document.getElementById('toggle-lights-btn'),
    autoRotateBtn: document.getElementById('auto-rotate-btn')
};

// --- Audio System ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSound(type) {
    if (!state.settings.sound) return;
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    const now = audioCtx.currentTime;
    switch (type) {
        case 'hover': osc.frequency.setValueAtTime(400, now); osc.frequency.exponentialRampToValueAtTime(600, now + 0.05); gain.gain.setValueAtTime(0.05, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05); osc.start(now); osc.stop(now + 0.05); break;
        case 'click': osc.type = 'square'; osc.frequency.setValueAtTime(200, now); gain.gain.setValueAtTime(0.1, now); gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1); osc.start(now); osc.stop(now + 0.1); break;
        case 'success': osc.frequency.setValueAtTime(400, now); osc.frequency.exponentialRampToValueAtTime(800, now + 0.2); gain.gain.setValueAtTime(0.1, now); gain.gain.linearRampToValueAtTime(0, now + 0.4); osc.start(now); osc.stop(now + 0.4); break;
        case 'message': osc.type = 'triangle'; osc.frequency.setValueAtTime(300, now); osc.frequency.linearRampToValueAtTime(500, now + 0.1); gain.gain.setValueAtTime(0.05, now); gain.gain.linearRampToValueAtTime(0, now + 0.3); osc.start(now); osc.stop(now + 0.3); break;
    }
}

// --- Initialization ---
function init() {
    el.startBtn.addEventListener('click', () => {
        playSound('success');
        el.landing.classList.add('hidden');
        setTimeout(() => { el.appWrapper.classList.remove('hidden'); el.appWrapper.classList.add('visible'); }, 500);
    });

    el.navBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const view = e.target.closest('.nav-btn').dataset.view;
            switchView(view);
            playSound('click');
            if (view === 'showroom-view' && !state.showroom.scene) initThreeJS();
        });
        btn.addEventListener('mouseenter', () => playSound('hover'));
    });

    el.sendBtn.addEventListener('click', sendMessage);
    el.input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } });

    if (state.apiKey) el.apiKeyInput.value = state.apiKey;
    el.saveKeyBtn.addEventListener('click', () => {
        state.apiKey = el.apiKeyInput.value.trim();
        localStorage.setItem('gemini_api_key', state.apiKey);
        showToast('Chave API salva!', 'success');
        playSound('success');
    });

    el.personaBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            el.personaBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            state.persona = btn.dataset.persona;
            playSound('click');
        });
    });

    el.matchLike.addEventListener('click', () => handleSwipe('right'));
    el.matchDislike.addEventListener('click', () => handleSwipe('left'));
    el.attachBtn.addEventListener('click', () => el.imageInput.click());
    el.imageInput.addEventListener('change', handleImageUpload);
    document.getElementById('toggle-sidebar').addEventListener('click', () => el.sidebar.classList.add('active'));
    document.getElementById('close-sidebar-mobile').addEventListener('click', () => el.sidebar.classList.remove('active'));

    // Showroom Controls
    el.colorBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            changeCarColor(parseInt(btn.dataset.color));
            playSound('click');
        });
    });
    el.toggleLightsBtn.addEventListener('click', toggleLights);
    el.autoRotateBtn.addEventListener('click', () => {
        state.showroom.autoRotate = !state.showroom.autoRotate;
        el.autoRotateBtn.classList.toggle('active');
        playSound('click');
    });

    // Add Showroom and Configurator Buttons to Sidebar
    if (!document.querySelector('[data-view="showroom-view"]')) {
        const navContainer = document.querySelector('.sidebar-nav'); // Assuming class exists or append to sidebar

        const btnShowroom = document.createElement('button');
        btnShowroom.className = 'nav-btn';
        btnShowroom.dataset.view = 'showroom-view';
        btnShowroom.innerHTML = '<i class="fa-solid fa-cube"></i> Showroom 3D';
        btnShowroom.addEventListener('click', () => { switchView('showroom-view'); playSound('click'); if (!state.showroom.scene) initThreeJS(); });

        const btnConfig = document.createElement('button');
        btnConfig.className = 'nav-btn';
        btnConfig.dataset.view = 'configurator-view';
        btnConfig.innerHTML = '<i class="fa-solid fa-sliders"></i> Configurator';
        btnConfig.addEventListener('click', () => { switchView('configurator-view'); playSound('click'); });

        // Append to sidebar (find the right place)
        const sidebarFooter = document.querySelector('.sidebar-footer');
        el.sidebar.insertBefore(btnShowroom, sidebarFooter);
        el.sidebar.insertBefore(btnConfig, sidebarFooter);
    }

    // Model Selector Listeners
    document.querySelectorAll('.select-model-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const model = e.target.closest('.model-card').dataset.model;
            if (window.startConfigurator) {
                window.startConfigurator(model);
                playSound('success');
            }
        });
    });

    renderGarage();
    loadMatchDeck();
}

function switchView(viewId) {
    el.views.forEach(v => v.classList.remove('active'));
    const view = document.getElementById(viewId);
    if (view) view.classList.add('active');

    el.navBtns.forEach(b => b.classList.remove('active'));
    // Also check dynamically added buttons
    document.querySelectorAll('.nav-btn').forEach(b => {
        if (b.dataset.view === viewId) b.classList.add('active');
        else b.classList.remove('active');
    });

    state.currentView = viewId;
    const titles = {
        'chat-view': 'Cockpit',
        'garage-view': 'Garagem Virtual',
        'match-view': 'Car Match',
        'settings-view': 'Configurações',
        'showroom-view': 'Holo-Showroom',
        'configurator-view': 'Porsche Configurator'
    };
    el.contextTitle.textContent = titles[viewId] || 'System';
    if (window.innerWidth <= 768) el.sidebar.classList.remove('active');
}

// --- Three.js Showroom Logic ---
function initThreeJS() {
    const container = el.showroomContainer;
    const w = container.clientWidth;
    const h = container.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050505);
    scene.fog = new THREE.Fog(0x050505, 10, 50);

    // Camera
    const camera = new THREE.PerspectiveCamera(45, w / h, 0.1, 100);
    camera.position.set(5, 3, 5);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    container.appendChild(renderer.domElement);

    // Controls
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2 - 0.1; // Don't go below ground

    // Floor
    const grid = new THREE.GridHelper(50, 50, 0x00f2ff, 0x111111);
    scene.add(grid);

    const planeGeo = new THREE.PlaneGeometry(50, 50);
    const planeMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.1, metalness: 0.8 });
    const plane = new THREE.Mesh(planeGeo, planeMat);
    plane.rotation.x = -Math.PI / 2;
    plane.receiveShadow = true;
    scene.add(plane);

    // Lighting
    const ambient = new THREE.AmbientLight(0xffffff, 0.2);
    scene.add(ambient);

    const spot = new THREE.SpotLight(0xffffff, 2);
    spot.position.set(5, 10, 5);
    spot.castShadow = true;
    scene.add(spot);

    const neonBlue = new THREE.PointLight(0x00f2ff, 1, 20);
    neonBlue.position.set(2, 2, 2);
    scene.add(neonBlue);

    const neonPink = new THREE.PointLight(0xbc13fe, 1, 20);
    neonPink.position.set(-2, 2, -2);
    scene.add(neonPink);

    // Procedural Car (Cyber-Concept)
    const carGroup = new THREE.Group();

    // Chassis
    const chassisGeo = new THREE.BoxGeometry(2, 0.5, 4.5);
    const chassisMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2, metalness: 0.8 });
    const chassis = new THREE.Mesh(chassisGeo, chassisMat);
    chassis.position.y = 0.75;
    chassis.castShadow = true;
    carGroup.add(chassis);

    // Cabin
    const cabinGeo = new THREE.BoxGeometry(1.6, 0.6, 2.5);
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0, metalness: 1 }); // Glass-like
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.y = 1.3;
    cabin.position.z = -0.2;
    carGroup.add(cabin);

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 32);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    const wheelPos = [
        { x: 1.1, z: 1.5 }, { x: -1.1, z: 1.5 },
        { x: 1.1, z: -1.5 }, { x: -1.1, z: -1.5 }
    ];
    wheelPos.forEach(pos => {
        const wheel = new THREE.Mesh(wheelGeo, wheelMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(pos.x, 0.4, pos.z);
        wheel.castShadow = true;
        carGroup.add(wheel);
    });

    // Headlights (Meshes)
    const lightGeo = new THREE.BoxGeometry(0.4, 0.1, 0.1);
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const lLight = new THREE.Mesh(lightGeo, lightMat);
    lLight.position.set(0.6, 0.8, 2.26);
    const rLight = new THREE.Mesh(lightGeo, lightMat);
    rLight.position.set(-0.6, 0.8, 2.26);
    carGroup.add(lLight);
    carGroup.add(rLight);

    scene.add(carGroup);

    state.showroom = { scene, camera, renderer, car: chassis, controls, autoRotate: true, lightsOn: false, group: carGroup };

    // Animation Loop
    function animate() {
        requestAnimationFrame(animate);
        controls.update();
        if (state.showroom.autoRotate) {
            carGroup.rotation.y += 0.005;
        }
        renderer.render(scene, camera);
    }
    animate();

    // Resize Handler
    window.addEventListener('resize', () => {
        const nw = container.clientWidth;
        const nh = container.clientHeight;
        renderer.setSize(nw, nh);
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
    });
}

function changeCarColor(hex) {
    if (state.showroom.car) {
        state.showroom.car.material.color.setHex(hex);
    }
}

function toggleLights() {
    state.showroom.lightsOn = !state.showroom.lightsOn;
    const color = state.showroom.lightsOn ? 0x00f2ff : 0xffffff;
    // Simple toggle logic for demo (could add actual SpotLights attached to car)
    if (state.showroom.group) {
        // Find headlights
        state.showroom.group.children.forEach(child => {
            if (child.material.type === 'MeshBasicMaterial') {
                child.material.color.setHex(color);
            }
        });
    }
    showToast(state.showroom.lightsOn ? 'Luzes Neon Ativadas' : 'Luzes Padrão', 'info');
}

// --- Chat Logic (Existing) ---
async function sendMessage() {
    const text = el.input.value.trim();
    if (!text && !state.imageBase64) return;
    if (!state.apiKey) { showToast('Configure sua API Key primeiro!', 'error'); switchView('settings-view'); return; }
    document.getElementById('welcome-screen').style.display = 'none';
    el.input.value = '';
    const userMsg = { role: 'user', content: text, image: state.imageBase64 };
    addMessageToUI(userMsg);
    state.chatHistory.push(userMsg);
    state.imageBase64 = null;
    el.imagePreview.innerHTML = '';
    playSound('click');
    const loadingId = addLoadingIndicator();
    try {
        const responseText = await callGeminiAPI(state.chatHistory);
        removeLoadingIndicator(loadingId);
        const botMsg = { role: 'model', content: responseText };
        addMessageToUI(botMsg, true);
        state.chatHistory.push(botMsg);
        playSound('message');
        checkForCarData(responseText);
    } catch (error) {
        removeLoadingIndicator(loadingId);
        showToast(error.message, 'error');
    }
}

async function callGeminiAPI(history) {
    let systemInstruction = "Você é o CarFinder AI Exclusive. Responda de forma curta, elegante e futurista.";
    if (state.persona === 'salesman') systemInstruction += " Seja persuasivo.";
    if (state.persona === 'economist') systemInstruction += " Foque em custos.";
    const contents = history.map(msg => {
        const parts = [];
        if (msg.content) parts.push({ text: msg.content });
        if (msg.image) { parts.push({ inline_data: { mime_type: "image/jpeg", data: msg.image.split(',')[1] } }); }
        return { role: msg.role, parts: parts };
    });
    const finalContents = [{ role: "user", parts: [{ text: `System: ${systemInstruction}` }] }, { role: "model", parts: [{ text: "Sistema online." }] }, ...contents];
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${state.modelName}:generateContent?key=${state.apiKey}`;
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contents: finalContents }) });
    if (!response.ok) throw new Error('Erro na API');
    const data = await response.json();
    return data.candidates[0].content.parts[0].text;
}

function addMessageToUI(msg, animate = false) {
    const div = document.createElement('div');
    div.className = `message ${msg.role === 'user' ? 'user-message' : 'bot-message'}`;
    let contentHtml = '';
    if (msg.image) contentHtml += `<img src="${msg.image}" style="max-width: 200px; border-radius: 8px; margin-bottom: 10px;">`;
    contentHtml += parseMarkdown(msg.content);
    div.innerHTML = `<div class="avatar"><i class="fa-solid ${msg.role === 'user' ? 'fa-user' : 'fa-robot'}"></i></div><div class="content">${contentHtml}</div>`;
    el.msgs.appendChild(div);
    el.msgs.scrollTop = el.msgs.scrollHeight;
}

function parseMarkdown(text) { if (!text) return ''; if (typeof marked !== 'undefined') return marked.parse(text); return text; }
function addLoadingIndicator() { const id = 'loading-' + Date.now(); const div = document.createElement('div'); div.className = 'message bot-message'; div.id = id; div.innerHTML = `<div class="avatar"><i class="fa-solid fa-robot"></i></div><div class="content">Processando dados...</div>`; el.msgs.appendChild(div); el.msgs.scrollTop = el.msgs.scrollHeight; return id; }
function removeLoadingIndicator(id) { const e = document.getElementById(id); if (e) e.remove(); }
function checkForCarData(text) { if (text.includes('Modelo:') || text.includes('Preço:')) { } }
function renderGarage() {
    el.garageGrid.innerHTML = '';
    if (state.garage.length === 0) { el.garageGrid.innerHTML = `<div class="empty-state" style="grid-column: 1/-1; text-align: center; color: var(--text-muted);"><i class="fa-solid fa-car-tunnel" style="font-size: 3rem; margin-bottom: 1rem;"></i><p>Sua garagem está vazia.</p></div>`; return; }
    state.garage.forEach(car => {
        const card = document.createElement('div'); card.className = 'car-card';
        card.innerHTML = `<div class="car-image"><i class="fa-solid fa-car fa-3x"></i></div><div class="car-info"><h3>${car.model}</h3><p class="car-price">${car.price}</p></div>`;
        el.garageGrid.appendChild(card);
    });
}
function loadMatchDeck() {
    state.matchDeck = [
        { id: 1, model: 'Honda Civic Type R', price: 'R$ 430.000', img: 'https://images.unsplash.com/photo-1605559424843-9e4c228bf1c2?auto=format&fit=crop&w=400' },
        { id: 2, model: 'Porsche 911 Carrera', price: 'R$ 900.000', img: 'https://images.unsplash.com/photo-1503376763036-066120622c74?auto=format&fit=crop&w=400' },
        { id: 3, model: 'Tesla Model 3', price: 'R$ 300.000', img: 'https://images.unsplash.com/photo-1560958089-b8a1929cea89?auto=format&fit=crop&w=400' }
    ];
    renderMatchCard();
}
function renderMatchCard() {
    el.matchStack.innerHTML = '';
    if (state.matchDeck.length === 0) { el.matchStack.innerHTML = '<div class="match-placeholder"><p>Sem mais carros.</p></div>'; return; }
    const car = state.matchDeck[0];
    const card = document.createElement('div'); card.className = 'tinder-card';
    card.innerHTML = `<img src="${car.img}" alt="${car.model}"><div class="tinder-info"><h2>${car.model}</h2><p style="color: var(--success)">${car.price}</p></div>`;
    el.matchStack.appendChild(card);
}
function handleSwipe(direction) {
    if (state.matchDeck.length === 0) return;
    const card = document.querySelector('.tinder-card'); if (!card) return;
    const x = direction === 'right' ? 200 : -200; const rotate = direction === 'right' ? 20 : -20;
    card.style.transition = 'transform 0.5s ease'; card.style.transform = `translate(${x}px, 0) rotate(${rotate}deg)`; card.style.opacity = '0';
    if (direction === 'right') { const car = state.matchDeck[0]; state.garage.push(car); localStorage.setItem('virtual_garage', JSON.stringify(state.garage)); renderGarage(); showToast('Carro salvo na garagem!', 'success'); playSound('success'); } else { playSound('click'); }
    setTimeout(() => { state.matchDeck.shift(); renderMatchCard(); }, 300);
}
function showToast(msg, type) { const div = document.createElement('div'); div.className = `toast ${type}`; div.style.cssText = `background: #333; color: white; padding: 1rem; margin-top: 10px; border-left: 4px solid ${type === 'error' ? 'red' : 'green'};`; div.innerText = msg; el.toastContainer.appendChild(div); setTimeout(() => div.remove(), 3000); }
function handleImageUpload(e) { const file = e.target.files[0]; if (!file) return; const reader = new FileReader(); reader.onload = (e) => { state.imageBase64 = e.target.result; el.imagePreview.innerHTML = `<img src="${state.imageBase64}" style="width: 50px; height: 50px; border-radius: 4px;">`; }; reader.readAsDataURL(file); }
window.setInput = (t) => { el.input.value = t; sendMessage(); };

init();
