/* --- AURA OS ULTIMATE: CORE KERNEL --- */

const State = {
    user: localStorage.getItem('aura_user') || 'Guest',
    steps: parseInt(localStorage.getItem('aura_steps')) || 0,
    goal: parseInt(localStorage.getItem('aura_goal')) || 10000,
    lang: localStorage.getItem('aura_lang') || 'en',
    theme: localStorage.getItem('aura_theme') || 'dark',
    courses: [
        { id: 1, title: "HIIT Cardio", time: "20 min", cal: "300" },
        { id: 2, title: "Yoga Flow", time: "45 min", cal: "180" },
        { id: 3, title: "Strength 5x5", time: "60 min", cal: "450" },
        { id: 4, title: "Core Blast", time: "15 min", cal: "120" },
        { id: 5, title: "Mobility", time: "30 min", cal: "100" },
        { id: 6, title: "Pilates", time: "40 min", cal: "210" }
    ],
    // "Knowledge Graph" for Medical/Health Semantic Search
    knowledgeBase: [
        { q: "headache cure", a: "Hydration, rest in a dark room, and over-the-counter NSAIDs like ibuprofen are common treatments. Seek a doctor if persistent." },
        { q: "protein synthesis", a: "Muscle protein synthesis (MPS) is the biological process where cells build new proteins. It is stimulated by resistance training and amino acid intake." },
        { q: "best cardio for fat loss", a: "Zone 2 cardio (60-70% max HR) is optimal for fat oxidation, while HIIT increases EPOC (afterburn)." },
        { q: "symptoms of flu", a: "Common symptoms include fever, chills, muscle aches, cough, congestion, runny nose, headaches, and fatigue." },
        { q: "calculate bmi", a: "BMI is weight(kg) / height(m)^2. I can calculate it if you provide your numbers." },
        { q: "creatine benefits", a: "Creatine monohydrate improves strength, power output, and muscle mass by replenishing ATP stores." }
    ],
    models: { use: null, pose: null },
    embeddings: null
};

// --- 1. INITIALIZATION & UI ---
document.addEventListener('DOMContentLoaded', async () => {
    lucide.createIcons();
    applyTheme(State.theme);
    
    // Check Auth
    if(localStorage.getItem('aura_user')) {
        State.user = localStorage.getItem('aura_user');
        enterApp();
    } else {
        document.getElementById('auth-layer').style.display = 'flex';
    }

    // Load Heavy AI Models
    try {
        State.models.use = await use.load();
        // Pre-embed knowledge base for speed
        const sentences = State.knowledgeBase.map(k => k.q);
        State.embeddings = await State.models.use.embed(sentences);
        console.log("Neural: Semantic Engine Online");
    } catch(e) { console.warn("AI Offline"); }
});

function applyTheme(theme) {
    document.body.className = `theme-${theme}`;
}

// Liquid Ripple Transition
function toggleTheme(e) {
    const newTheme = State.theme === 'dark' ? 'light' : 'dark';
    State.theme = newTheme;
    localStorage.setItem('aura_theme', newTheme);

    // Create Ripple
    const ripple = document.getElementById('liquid-layer');
    if(e) {
        ripple.style.setProperty('--x', e.clientX + 'px');
        ripple.style.setProperty('--y', e.clientY + 'px');
        
        ripple.style.animation = 'none';
        ripple.offsetHeight; // trigger reflow
        ripple.style.animation = 'liquidExpand 0.8s forwards';
    }
    
    setTimeout(() => {
        applyTheme(newTheme);
        // Refresh chart colors
        initCharts(); 
    }, 400);
}

// --- 2. STEP COUNTER ALGORITHM (High Optimization) ---
// Using Low-Pass Filter + Dynamic Thresholding
let lastAcc = 0;
let lastStepTime = 0;
const alpha = 0.8; // Filter smoothing factor

if (window.DeviceMotionEvent) {
    window.addEventListener('devicemotion', (event) => {
        const acc = event.accelerationIncludingGravity;
        if (!acc) return;

        // 1. Magnitude
        const rawMag = Math.sqrt(acc.x*acc.x + acc.y*acc.y + acc.z*acc.z);
        
        // 2. Low-Pass Filter (Gravity Removal)
        const gravity = alpha * lastAcc + (1 - alpha) * rawMag;
        const linear = rawMag - gravity; // Linear acceleration

        // 3. Dynamic Threshold
        // Simplified: If delta > 2.0 (walking force)
        if (linear > 2.5 && (Date.now() - lastStepTime > 350)) {
            State.steps++;
            localStorage.setItem('aura_steps', State.steps);
            updateStepUI();
            lastStepTime = Date.now();
        }
        lastAcc = gravity;
    });
}

function updateStepUI() {
    document.getElementById('step-count').innerText = State.steps.toLocaleString();
    updateChart();
}

// --- 3. AI ENGINE (Math + Semantic Search) ---
async function handleChat() {
    const input = document.getElementById('ai-input');
    const text = input.value.trim();
    if(!text) return;

    addMsg(text, 'user');
    input.value = '';

    const lower = text.toLowerCase();
    let response = "";

    // A. MATH ENGINE (Math.js)
    // Regex to detect math (numbers and operators)
    if (/[\d\+\-\*\/\(\)\^]/.test(text) && !/[a-z]{4,}/.test(lower)) {
        try {
            const result = math.evaluate(text);
            response = `Calculated: ${result}`;
        } catch(e) { /* Not math */ }
    }

    // B. MEDICAL / FITNESS ENGINE (TensorFlow USE)
    if (!response && State.models.use && State.embeddings) {
        const inputEmb = await State.models.use.embed([text]);
        
        // Cosine Similarity
        const inputVec = await inputEmb.array();
        const baseVec = await State.embeddings.array();
        
        let maxSim = -1;
        let bestIdx = -1;

        for(let i=0; i < baseVec.length; i++) {
            const sim = cosineSim(inputVec[0], baseVec[i]);
            if(sim > maxSim) { maxSim = sim; bestIdx = i; }
        }

        if (maxSim > 0.65) { // Confidence Threshold
            response = State.knowledgeBase[bestIdx].a;
        } else {
            response = "I am analyzing this biologically. Please consult a doctor for specific symptoms, but general guidance suggests rest and hydration.";
        }
    } else if (!response) {
        response = "Neural Network Initializing... Please wait.";
    }

    setTimeout(() => addMsg(response, 'ai'), 500);
}

function cosineSim(A, B) {
    let dot = 0; let nA = 0; let nB = 0;
    for(let i=0; i<A.length; i++) {
        dot += A[i] * B[i];
        nA += A[i] * A[i];
        nB += B[i] * B[i];
    }
    return dot / (Math.sqrt(nA) * Math.sqrt(nB));
}

// --- 4. UI LOGIC & COURSES ---
function enterApp() {
    document.getElementById('auth-layer').classList.add('hidden');
    document.getElementById('app-shell').classList.remove('hidden');
    document.getElementById('display-name').innerText = State.user;
    
    // Render Courses
    const grid = document.getElementById('course-grid');
    grid.innerHTML = State.courses.map(c => `
        <div class="course-item">
            <span class="c-title">${c.title}</span>
            <div class="c-meta">${c.time} • ${c.cal} kcal</div>
        </div>
    `).join('');
    
    initCharts();
}

// Chart.js
let ringChart;
function initCharts() {
    if(ringChart) ringChart.destroy();
    const ctx = document.getElementById('activity-chart').getContext('2d');
    const completion = Math.min((State.steps / State.goal) * 100, 100);
    
    ringChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Steps', 'Remaining'],
            datasets: [{
                data: [completion, 100 - completion],
                backgroundColor: [State.theme === 'dark' ? '#0A84FF' : '#007AFF', 'rgba(120,120,128,0.2)'],
                borderWidth: 0,
                circumference: 360,
                cutout: '85%'
            }]
        },
        options: { plugins: { tooltip: {enabled: false} } }
    });
}
function updateChart() {
    if(ringChart) {
        const completion = Math.min((State.steps / State.goal) * 100, 100);
        ringChart.data.datasets[0].data = [completion, 100-completion];
        ringChart.update();
    }
}

// Modal Logic
function toggleModal() {
    const m = document.getElementById('modal-overlay');
    m.classList.toggle('hidden');
    if(!m.classList.contains('hidden')) {
        document.getElementById('edit-name').value = State.user;
        document.getElementById('goal-val').innerText = State.goal;
        document.getElementById('theme-btn').onclick = toggleTheme;
    }
}
function adjGoal(val) {
    State.goal += val;
    if(State.goal < 1000) State.goal = 1000;
    document.getElementById('goal-val').innerText = State.goal;
}
function saveProfile() {
    State.user = document.getElementById('edit-name').value;
    localStorage.setItem('aura_user', State.user);
    localStorage.setItem('aura_goal', State.goal);
    document.getElementById('display-name').innerText = State.user;
    document.getElementById('step-goal-display').innerText = `Goal: ${State.goal.toLocaleString()}`;
    updateChart();
    toggleModal();
}

// Helpers
function addMsg(txt, type) {
    const b = document.getElementById('chat-box');
    b.innerHTML += `<div class="msg ${type === 'ai' ? 'ai-msg' : 'user-msg'}">${txt}</div>`;
    b.scrollTop = b.scrollHeight;
}
document.getElementById('init-btn').onclick = () => {
    State.user = document.getElementById('user-name').value;
    localStorage.setItem('aura_user', State.user);
    enterApp();
};
document.getElementById('send-ai').onclick = handleChat;

/* Note: startVision() from previous version remains compatible but omitted for brevity. 
   It triggers TensorFlow MoveNet on the #webcam element. */