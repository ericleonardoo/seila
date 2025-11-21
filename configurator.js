// --- Porsche Configurator Logic ---

const configState = {
    scene: null,
    camera: null,
    renderer: null,
    carModel: null,
    controls: null,
    currentModel: '911',
    materials: {},
    activeColor: '#0040ff', // Shark Blue-ish
    price: 995000
};

const modelsData = {
    '911': {
        name: '911 Carrera',
        basePrice: 995000,
        colors: [
            { name: 'Shark Blue', hex: '#0040ff', price: 0 },
            { name: 'Guards Red', hex: '#cc0000', price: 0 },
            { name: 'Racing Yellow', hex: '#ffcc00', price: 0 },
            { name: 'Carrara White', hex: '#f0f0f0', price: 0 },
            { name: 'Jet Black', hex: '#050505', price: 0 },
            { name: 'Python Green', hex: '#00aa44', price: 15000 }
        ],
        wheels: [
            { name: 'Carrera S', price: 0, img: 'https://files.porsche.com/filestore/image/multimedia/none/992-carrera-s-wheel/normal/3f3f3f/porsche-wheel.png' },
            { name: 'RS Spyder', price: 12000, img: 'https://files.porsche.com/filestore/image/multimedia/none/992-rs-spyder-wheel/normal/3f3f3f/porsche-wheel.png' }
        ]
    }
};

function initConfigurator() {
    // DOM Elements
    const container = document.getElementById('config-canvas-container');
    if (!container) return;
    const width = container.clientWidth;
    const height = container.clientHeight;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111111);
    scene.fog = new THREE.Fog(0x111111, 10, 50);

    // Camera
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(4, 1.5, 4);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = ''; // Clear previous
    container.appendChild(renderer.domElement);

    // Controls
    const controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 3;
    controls.maxDistance = 10;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;

    // Lighting (Studio Setup)
    const ambient = new THREE.AmbientLight(0xffffff, 0.3);
    scene.add(ambient);

    const keyLight = new THREE.SpotLight(0xffffff, 2);
    keyLight.position.set(5, 8, 5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    scene.add(keyLight);

    const fillLight = new THREE.PointLight(0xffffff, 0.8);
    fillLight.position.set(-5, 2, -5);
    scene.add(fillLight);

    const rimLight = new THREE.PointLight(0x00f2ff, 1); // Cyber touch
    rimLight.position.set(0, 5, -8);
    scene.add(rimLight);

    // Floor
    const floorGeo = new THREE.PlaneGeometry(50, 50);
    const floorMat = new THREE.MeshStandardMaterial({
        color: 0x050505,
        roughness: 0.1,
        metalness: 0.5
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // HDRI Loader
    new THREE.RGBELoader()
        .setPath('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/')
        .load('studio_small_09_1k.hdr', function (texture) {
            texture.mapping = THREE.EquirectangularReflectionMapping;
            scene.environment = texture;
        });

    // Load Car Model
    loadCarModel(scene);

    configState.scene = scene;
    configState.camera = camera;
    configState.renderer = renderer;
    configState.controls = controls;

    // Background Toggle Logic
    const toggleBgBtn = document.getElementById('toggle-bg-btn');
    if (toggleBgBtn) {
        // Remove old listeners to prevent duplicates
        const newBtn = toggleBgBtn.cloneNode(true);
        toggleBgBtn.parentNode.replaceChild(newBtn, toggleBgBtn);

        newBtn.addEventListener('click', () => {
            const isDark = scene.background.getHex() === 0x111111;
            if (isDark) {
                scene.background = new THREE.Color(0xffffff);
                scene.fog = new THREE.Fog(0xffffff, 10, 50);
                newBtn.innerHTML = '<i class="fa-solid fa-moon"></i>';
                if (floor) floor.material.color.set(0xeeeeee);
            } else {
                scene.background = new THREE.Color(0x111111);
                scene.fog = new THREE.Fog(0x111111, 10, 50);
                newBtn.innerHTML = '<i class="fa-solid fa-sun"></i>';
                if (floor) floor.material.color.set(0x050505);
            }
        });
    }

    animate();
    window.addEventListener('resize', onWindowResize);
}

function loadCarModel(scene) {
    if (typeof showToast === 'function') showToast('Carregando modelo 3D...', 'info');

    const loader = new THREE.GLTFLoader();
    const url = './carros/porsche911carrera4s.glb';

    loader.load(url, function (gltf) {
        const car = gltf.scene;

        // --- Auto-Scale & Center Logic ---
        // 1. Initial Box to determine scale
        const boxRaw = new THREE.Box3().setFromObject(car);
        const sizeRaw = boxRaw.getSize(new THREE.Vector3());
        const maxDim = Math.max(sizeRaw.x, sizeRaw.y, sizeRaw.z);

        // 2. Apply Scale (Target size: 5 units)
        const scale = 5 / maxDim;
        car.scale.set(scale, scale, scale);

        // 3. Re-calculate Box after scaling to position correctly
        car.updateMatrixWorld(true); // Ensure transforms are applied
        const box = new THREE.Box3().setFromObject(car);
        const center = box.getCenter(new THREE.Vector3());

        // 4. Center X/Z and Align Bottom to Floor (Y=0)
        car.position.x += (0 - center.x);
        car.position.z += (0 - center.z);
        car.position.y += (0.02 - box.min.y); // 0.02 margin for shadow

        car.traverse((child) => {
            if (child.isMesh) {
                child.castShadow = true;
                child.receiveShadow = true;

                // Smart Material Detection
                const matName = child.material.name.toLowerCase();
                if (matName.includes('paint') || matName.includes('body') || matName.includes('metal_primary') || matName.includes('color')) {
                    configState.materials.paint = child.material;
                    child.material.color.set(configState.activeColor);
                    child.material.metalness = 0.7;
                    child.material.roughness = 0.2;
                    child.material.clearcoat = 1.0;
                    child.material.clearcoatRoughness = 0.05;
                }
            }
        });

        scene.add(car);
        configState.carModel = car;

        // Intro Animation
        gsap.from(car.rotation, { y: Math.PI, duration: 2, ease: "power2.out" });
        if (typeof showToast === 'function') showToast('Modelo carregado com sucesso!', 'success');

    }, function (xhr) {
        // Progress
        console.log((xhr.loaded / xhr.total * 100) + '% loaded');
    }, function (error) {
        console.error('Error loading local model:', error);
        if (typeof showToast === 'function') showToast('Erro ao carregar modelo. Usando fallback.', 'error');
        createProceduralFallback(scene);
    });
}

function createProceduralFallback(scene) {
    const group = new THREE.Group();

    // Body
    const bodyGeo = new THREE.BoxGeometry(2, 0.6, 4.5);
    const bodyMat = new THREE.MeshStandardMaterial({ color: configState.activeColor, metalness: 0.8, roughness: 0.2 });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.position.y = 0.8;
    body.castShadow = true;
    configState.materials.paint = bodyMat;
    group.add(body);

    // Cabin
    const cabinGeo = new THREE.BoxGeometry(1.8, 0.7, 2.5);
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x111, roughness: 0 });
    const cabin = new THREE.Mesh(cabinGeo, cabinMat);
    cabin.position.set(0, 1.4, -0.2);
    group.add(cabin);

    scene.add(group);
    configState.carModel = group;
}

function animate() {
    requestAnimationFrame(animate);
    if (configState.controls) configState.controls.update();
    if (configState.renderer && configState.scene && configState.camera) {
        configState.renderer.render(configState.scene, configState.camera);
    }
}

function onWindowResize() {
    if (!configState.camera || !configState.renderer) return;
    const container = document.getElementById('config-canvas-container');
    if (!container) return;
    configState.camera.aspect = container.clientWidth / container.clientHeight;
    configState.camera.updateProjectionMatrix();
    configState.renderer.setSize(container.clientWidth, container.clientHeight);
}

// --- UI Logic ---

function setupConfiguratorUI() {
    // Populate Colors
    const colorGrid = document.getElementById('exterior-colors');
    if (colorGrid) {
        colorGrid.innerHTML = '';
        modelsData['911'].colors.forEach(color => {
            const btn = document.createElement('div');
            btn.className = 'color-swatch';
            btn.style.backgroundColor = color.hex;
            btn.title = color.name;
            if (color.hex === configState.activeColor) btn.classList.add('active');

            btn.addEventListener('click', () => {
                document.querySelectorAll('.color-swatch').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                updateCarColor(color.hex);
            });
            colorGrid.appendChild(btn);
        });
    }

    // Tabs
    const tabs = document.querySelectorAll('.config-tab');
    const panels = document.querySelectorAll('.config-panel');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            panels.forEach(p => p.classList.remove('active'));
            tab.classList.add('active');
            const panel = document.getElementById(`panel-${tab.dataset.tab}`);
            if (panel) panel.classList.add('active');
        });
    });

    // Back Button
    const backBtn = document.getElementById('back-to-models-btn');
    if (backBtn) {
        backBtn.addEventListener('click', () => {
            document.getElementById('configurator-ui').classList.remove('active');
            document.getElementById('model-selector-screen').classList.add('active');
        });
    }
}

function updateCarColor(hex) {
    configState.activeColor = hex;
    if (configState.materials.paint) {
        gsap.to(configState.materials.paint.color, {
            r: new THREE.Color(hex).r,
            g: new THREE.Color(hex).g,
            b: new THREE.Color(hex).b,
            duration: 0.5
        });
    }
}

// Global access for script.js
window.startConfigurator = (modelId) => {
    const selector = document.getElementById('model-selector-screen');
    const ui = document.getElementById('configurator-ui');

    if (selector) selector.classList.remove('active');
    if (ui) ui.classList.add('active');

    // Update Header
    const data = modelsData[modelId] || modelsData['911'];
    const nameEl = document.getElementById('config-model-name');
    const priceEl = document.getElementById('config-total-price');

    if (nameEl) nameEl.textContent = data.name;
    if (priceEl) priceEl.textContent = `R$ ${data.basePrice.toLocaleString('pt-BR')}`;

    // Init 3D
    setTimeout(initConfigurator, 100); // Wait for DOM
    setupConfiguratorUI();
};
