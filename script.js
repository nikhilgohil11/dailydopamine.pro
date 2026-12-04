// FocusFlow - Task Management App for ADHD

// Audio files to be preloaded
const AUDIO_FILES = [
    { id: 'rain', path: 'audio/rain.mp3', name: 'Rain' },
    { id: 'birds', path: 'audio/birds.mp3', name: 'Birds' },
    { id: 'water', path: 'audio/water.mp3', name: 'Water' },
    { id: 'wind', path: 'audio/wind.mp3', name: 'Wind' },
    { id: 'whitenoise', path: 'audio/whitenoise.mp3', name: 'White Noise' },
    { id: 'thunder', path: 'audio/thunder.mp3', name: 'Thunder' },
    { id: 'bonfire', path: 'audio/bonfire.mp3', name: 'Bonfire' },
    { id: 'gong', path: 'audio/gong.mp3', name: 'Gong' },
    { id: 'chatter', path: 'audio/chatter.mp3', name: 'Cafe Chatter' },
    { id: 'alpha', path: 'audio/alpha.mp3', name: 'Alpha Waves' }
];

// Global state
const state = {
    tasks: [],
    completedTasks: [],
    canceledTasks: [],
    activeTaskId: null,
    audioElements: {},
    currentAudio: null,
    timerInterval: null,
    isPaused: false,
    remainingTime: 0,
    timerStart: null, // <-- add this
    timerPausedAt: null, // <-- add this
    breakTimerInterval: null,
    soundPreferences: {},
    stats: {
        todayFocusTime: 0,
        tasksCompleted: 0,
        soundUsage: {}
    },
    activeSounds: {},
    completionSound: null
};

// Add these variables at the top with other state variables
let audioContext = null;
let completionSoundBuffer = null;
let localMusicFiles = [];
let localMusicPlayer = null;
let pendingTaskLocalMusicFiles = [];
const LOCAL_MUSIC_DB = 'dailydopamine_local_music';
const LOCAL_MUSIC_STORE = 'task_files';
let isLocalMusicPlaying = false;
let youtubePlayer = null;
let isYoutubePlaying = false;

let soundMixerState = {
    isPlaying: false,
    currentSound: null,
    volume: 0.5,
    sliderValues: {}
};

let localFilesState = {
    isPlaying: false,
    currentFile: null,
    volume: 0.5
};

let youtubeState = {
    isPlaying: false,
    currentUrl: null
};

// Sound mixer state
let soundVolumes = {
    rain: 50,
    birds: 50,
    water: 50,
    wind: 50,
    whitenoise: 50,
    thunder: 50,
    bonfire: 50,
    chatter: 50,
    alpha: 50
};

let selectedSound = null;
let soundElements = {};

// Preset Mixes Configuration
const presetMixes = {
    mix_focus: {
        sounds: ['whitenoise', 'alpha'],
        volumes: [70, 60]
    },
    mix_relaxation: {
        sounds: ['rain', 'wind', 'birds'],
        volumes: [60, 40, 50]
    },
    mix_sleep: {
        sounds: ['rain', 'whitenoise', 'alpha'],
        volumes: [50, 40, 30]
    },
    mix_nature: {
        sounds: ['rain', 'birds', 'water', 'wind'],
        volumes: [60, 50, 40, 30]
    },
    mix_random: {
        sounds: ['rain', 'birds', 'water', 'wind', 'whitenoise', 'thunder', 'bonfire', 'chatter', 'alpha', 'gong'],
        volumes: [50, 50, 50, 50, 50, 50, 50, 50, 50, 50]
    }
};

// Initialize sound elements
const sounds = {};

// Function to create and initialize audio elements
function initializeSoundElements() {
    AUDIO_FILES.forEach(file => {
        sounds[file.id] = new Audio();
        sounds[file.id].src = file.path;
        sounds[file.id].loop = true;
        sounds[file.id].preload = 'none'; // Don't preload on mobile
    });
}

// Sound state management
let activeSounds = new Set();
let currentVolume = 50;

// Initialize sounds after DOM content loaded
document.addEventListener('DOMContentLoaded', () => {
    initializeSoundElements();
    
    // Handle sound checkbox changes
    document.querySelectorAll('.sound-checkbox').forEach(checkbox => {
        checkbox.addEventListener('change', async (e) => {
            const soundName = e.target.dataset.sound;
            const sound = sounds[soundName];
            
            if (!sound) {
                console.error('Sound not found:', soundName);
                e.target.checked = false;
                return;
            }
            
            if (e.target.checked) {
                try {
                    sound.volume = currentVolume / 100;
                    // Load the audio first, then play
                    await sound.load();
                    await sound.play().catch(error => {
                        console.error('Error playing sound:', error);
                        // Reset checkbox if audio fails to play
                        e.target.checked = false;
                        activeSounds.delete(soundName);
                        
                        if (error.name === 'NotSupportedError' || error.name === 'NotAllowedError') {
                            sound.pause();
                            sound.currentTime = 0;
                            const message = error.name === 'NotAllowedError' 
                                ? 'Please interact with the page first to enable sound.'
                                : 'Sound playback is not supported on this device.';
                            console.log(message);
                        }
                    });
                    activeSounds.add(soundName);
                } catch (error) {
                    console.error('Error in sound playback:', error);
                    e.target.checked = false;
                    activeSounds.delete(soundName);
                }
            } else {
                // ***FIXED***: Only stop the unchecked sound. Leave others playing.
                sound.pause();
                sound.currentTime = 0;
                activeSounds.delete(soundName);
            }
            
            updateVolumeDisplay();
        });
    });
});

// Handle master volume slider
const masterVolumeSlider = document.getElementById('master-volume-slider');
const volumeValue = document.getElementById('volume-value');
const selectedSoundName = document.getElementById('selected-sound-name');

if (masterVolumeSlider) {
    masterVolumeSlider.addEventListener('input', (e) => {
        currentVolume = parseInt(e.target.value);
        if(volumeValue) volumeValue.textContent = `${currentVolume}%`;
        
        // Update volume for all active sounds
        activeSounds.forEach(soundName => {
            if (sounds[soundName]) {
                 sounds[soundName].volume = currentVolume / 100;
            }
        });
    });
}


// Handle preset mix buttons
document.querySelectorAll('.preset-mix-btn').forEach(button => {
    button.addEventListener('click', (e) => {
        const presetName = e.target.dataset.preset;
        const preset = presetMixes[presetName];
        
        // Uncheck all sounds first and stop them
        document.querySelectorAll('.sound-checkbox').forEach(checkbox => {
            checkbox.checked = false;
            const soundName = checkbox.dataset.sound;
            if (sounds[soundName]) {
                 sounds[soundName].pause();
                 sounds[soundName].currentTime = 0;
            }
        });
        
        // Clear active sounds set
        activeSounds.clear();
        
        // Apply preset
        if (preset) {
            preset.sounds.forEach((soundName, index) => {
                const checkbox = document.querySelector(`[data-sound="${soundName}"]`);
                if (checkbox && sounds[soundName]) {
                    checkbox.checked = true;
                    sounds[soundName].volume = preset.volumes[index] / 100;
                    sounds[soundName].play();
                    activeSounds.add(soundName);
                }
            });
        }
        
        // Update volume slider
        currentVolume = 50;
        if(masterVolumeSlider) masterVolumeSlider.value = currentVolume;
        if(volumeValue) volumeValue.textContent = `${currentVolume}%`;
        updateVolumeDisplay();
    });
});

function updateVolumeDisplay() {
    if (!selectedSoundName) return;
    if (activeSounds.size === 0) {
        selectedSoundName.textContent = 'Select a sound to adjust volume';
    } else if (activeSounds.size === 1) {
        const soundName = Array.from(activeSounds)[0];
        selectedSoundName.textContent = `Adjusting volume for ${soundName.charAt(0).toUpperCase() + soundName.slice(1)}`;
    } else {
        selectedSoundName.textContent = `Adjusting volume for ${activeSounds.size} active sounds`;
    }
}

// DOM Elements
const DOM = {
    loadingScreen: document.getElementById('loading-screen'),
    loadingBar: document.getElementById('loading-bar'),
    loadingText: document.getElementById('loading-text'),
    appContainer: document.getElementById('app-container'),
    sidebar: document.getElementById('sidebar'),
    sidebarOverlay: document.getElementById('sidebar-overlay'),
    menuToggle: document.getElementById('menu-toggle'),
    addTaskButton: document.getElementById('add-task-button'),
    createTaskFormContainer: document.getElementById('create-task-form-container'),
    closeCreateTaskFormButton: document.getElementById('close-create-task-form'),
    taskForm: document.getElementById('task-form'),
    taskNameInput: document.getElementById('task-name'),
    taskTimeInput: document.getElementById('task-time'),
    taskSoundInput: document.getElementById('task-sound'),
    taskYoutubeUrlInput: document.getElementById('task-youtube-url'),
    taskLocalMusicSection: document.getElementById('task-local-music-section'),
    taskLocalMusicInput: document.getElementById('task-local-music-input'),
    taskLocalMusicBtn: document.getElementById('task-local-music-btn'),
    taskLocalMusicLabel: document.getElementById('task-local-music-label'),
    taskList: document.getElementById('task-list'),
    emptyTaskList: document.getElementById('empty-task-list'),
    taskSearchInput: document.getElementById('task-search'),
    activeTaskContainer: document.getElementById('active-task-container'),
    noTaskMessage: document.getElementById('no-task-message'),
    activeTaskDiv: document.getElementById('active-task'),
    activeTaskName: document.getElementById('active-task-name'),
    timerDisplay: document.getElementById('timer-display'),
    timerBar: document.getElementById('timer-bar'),
    soundName: document.getElementById('sound-name'),
    startTaskButton: document.getElementById('start-task'),
    pauseTaskButton: document.getElementById('pause-task'),
    resumeTaskButton: document.getElementById('resume-task'),
    finishTaskButton: document.getElementById('finish-task'),
    cancelTaskButton: document.getElementById('cancel-task'),
    completionModal: document.getElementById('completion-modal'),
    completedTaskName: document.getElementById('completed-task-name'),
    nextTaskButton: document.getElementById('next-task-button'),
    takeBreakButton: document.getElementById('take-break-button'),
    endSessionButton: document.getElementById('end-session-button'),
    statsButton: document.getElementById('stats-button'),
    statsButtonMobile: document.getElementById('stats-button-mobile'), // Added mobile stats button
    statsModal: document.getElementById('stats-modal'),
    closeStatsButton: document.getElementById('close-stats'),
    statsTodayFocusTime: document.getElementById('today-focus-time'),
    statsTasksCompleted: document.getElementById('tasks-completed'),
    statsMostUsedSound: document.getElementById('most-used-sound'),
    statsRecentTasksList: document.getElementById('recent-tasks-list'),
    breakModal: document.getElementById('break-modal'),
    breakTimer: document.getElementById('break-timer'),
    endBreakButton: document.getElementById('end-break-button'),
    volumeControl: document.getElementById('master-volume-slider'),
    volumeDownButton: document.getElementById('volume-down'),
    volumeUpButton: document.getElementById('volume-up'),
    muteButton: document.getElementById('mute-button'),
    themeToggleButton: document.getElementById('theme-toggle'), // Main theme toggle
    themeToggleButtonMobile: document.getElementById('theme-toggle-mobile'), // Mobile theme toggle
    
    // Sound mixer elements
    masterVolumeSlider: document.getElementById('master-volume-slider'),
    volumeValue: document.getElementById('volume-value'),
    selectedSoundName: document.getElementById('selected-sound-name'),
    // Add to DOM object for easy access
    add5MinButton: document.getElementById('add-5min'),
    add10MinButton: document.getElementById('add-10min'),
    add15MinButton: document.getElementById('add-15min'),
    add25MinButton: document.getElementById('add-25min'),
    
    // Clear all tasks elements
    clearAllTasksButton: document.getElementById('clear-all-tasks-button'),
    clearAllTasksModal: document.getElementById('clear-all-tasks-modal'),
    confirmClearAllTasks: document.getElementById('confirm-clear-all-tasks'),
    cancelClearAllTasks: document.getElementById('cancel-clear-all-tasks'),

    // Auth elements
    authButton: document.getElementById('auth-button'),
    authButtonMobile: document.getElementById('auth-button-mobile'),
    authButtonText: document.getElementById('auth-button-text'),
    authButtonTextMobile: document.getElementById('auth-button-text-mobile'),
    authModal: document.getElementById('auth-modal'),
    closeAuthModal: document.getElementById('close-auth-modal'),
    authTabs: document.querySelectorAll('.auth-tab'),
    authPanes: document.querySelectorAll('.auth-pane'),
    authSigninForm: document.getElementById('auth-signin-form'),
    authSignupForm: document.getElementById('auth-signup-form'),
    authResetForm: document.getElementById('auth-reset-form'),
    authResetNewForm: document.getElementById('auth-reset-new-form'),
    authResetNewPane: document.getElementById('auth-reset-set-password-section'),
    authTabsContainer: document.getElementById('auth-tabs-container'),
    authResetNewError: document.getElementById('auth-reset-new-error'),
    authResetNewSuccess: document.getElementById('auth-reset-new-success'),
    authError: document.getElementById('auth-error'),
    authSignupError: document.getElementById('auth-signup-error'),
    authSignupSuccess: document.getElementById('auth-signup-success'),
    authResetError: document.getElementById('auth-reset-error'),
    authResetSuccess: document.getElementById('auth-reset-success')
};

// Neon Auth + Data API client (null when not configured)
let authClient = null;

/** True while user opened a password-reset link (session exists but we show “set password”, not “signed in”). */
let authRecoveryMode = false;

/** BroadcastChannel for telling other tabs (same origin) to navigate to the password-reset URL. */
let authRecoveryBc = null;
let authRecoveryNavBroadcastSent = false;

function setupAuthRecoveryCrossTab() {
    if (typeof BroadcastChannel !== 'undefined') {
        try {
            authRecoveryBc = new BroadcastChannel('ddp-auth-recovery-nav');
            authRecoveryBc.onmessage = (event) => {
                if (event.data?.type !== 'recovery-nav' || typeof event.data.href !== 'string') return;
                try {
                    const dest = new URL(event.data.href);
                    if (dest.origin !== window.location.origin) return;
                    if (window.location.href === event.data.href) return;
                    window.location.replace(event.data.href);
                } catch (_) { /* ignore */ }
            };
        } catch (_) { /* ignore */ }
    }
    window.addEventListener('storage', (e) => {
        if (e.key !== 'ddp-recovery-nav' || !e.newValue) return;
        try {
            const { href } = JSON.parse(e.newValue);
            if (typeof href !== 'string') return;
            const dest = new URL(href);
            if (dest.origin !== window.location.origin) return;
            if (window.location.href === href) return;
            window.location.replace(href);
        } catch (_) { /* ignore */ }
    });
}

/** When the user opens the reset link from email (often a new tab), notify other open tabs so they can navigate here. */
function broadcastPasswordRecoveryUrlToOtherTabs() {
    if (authRecoveryNavBroadcastSent) return;
    authRecoveryNavBroadcastSent = true;
    const href = window.location.href;
    try {
        if (authRecoveryBc) authRecoveryBc.postMessage({ type: 'recovery-nav', href });
    } catch (_) { /* ignore */ }
    try {
        localStorage.setItem('ddp-recovery-nav', JSON.stringify({ href, t: Date.now() }));
        setTimeout(() => {
            try { localStorage.removeItem('ddp-recovery-nav'); } catch (_) { /* ignore */ }
        }, 2500);
    } catch (_) { /* ignore */ }
}

setupAuthRecoveryCrossTab();

async function initAuthClient() {
    try {
        if (window.neonClient) {
            authClient = window.neonClient;
            return true;
        }
        if (window.neonClientReady) {
            authClient = await window.neonClientReady;
            return !!authClient;
        }
        if (typeof window.createNeonClientFromConfig === 'function') {
            authClient = window.createNeonClientFromConfig();
            return !!authClient;
        }
    } catch (err) {
        console.warn('Neon auth init failed:', err);
    }
    authClient = null;
    return false;
}

function getPasswordResetTokenFromUrl() {
    try {
        const params = new URLSearchParams(window.location.search);
        return params.get('token') || params.get('token_hash') || null;
    } catch (_) {
        return null;
    }
}

async function requestNeonPasswordReset(email, redirectTo) {
    const resetClient = window.neonPasswordResetClient;
    if (resetClient && typeof resetClient.requestPasswordReset === 'function') {
        const { error } = await resetClient.requestPasswordReset({ email, redirectTo });
        if (error) throw error;
        return;
    }
    if (authClient?.auth?.resetPasswordForEmail) {
        const { error } = await authClient.auth.resetPasswordForEmail(email, { redirectTo });
        if (error) throw error;
        return;
    }
    throw new Error('Password reset is not available');
}

async function completeNeonPasswordReset(newPassword) {
    const token = getPasswordResetTokenFromUrl();
    const resetClient = window.neonPasswordResetClient;
    if (token && resetClient && typeof resetClient.resetPassword === 'function') {
        const { error } = await resetClient.resetPassword({ newPassword, token });
        if (error) throw error;
        return;
    }
    throw new Error('Reset link is missing or expired. Request a new password reset email.');
}

function showAuthError(el, msg) {
    if (!el) return;
    el.textContent = msg || '';
    el.classList.toggle('hidden', !msg);
}

function setAuthModalHeaderForRecovery(isRecoveryFlow) {
    const title = document.getElementById('auth-modal-title');
    const subtitle = document.getElementById('auth-modal-subtitle');
    if (title) {
        title.textContent = isRecoveryFlow ? 'Set a new password' : 'Your Account';
    }
    if (subtitle) {
        subtitle.textContent = isRecoveryFlow
            ? 'Choose a password, then sign in with it.'
            : 'Sync tasks across devices';
    }
}

function switchAuthTab(tabName) {
    if (!DOM.authTabs || !DOM.authPanes) return;
    const signinAfterReset = document.getElementById('auth-signin-success-after-reset');
    if (signinAfterReset) {
        signinAfterReset.classList.add('hidden');
        signinAfterReset.textContent = '';
    }
    const isRecovery = tabName === 'reset-new';
    setAuthModalHeaderForRecovery(isRecovery);
    if (DOM.authTabsContainer) DOM.authTabsContainer.classList.remove('hidden');
    const tabHighlight = tabName === 'reset-new' ? 'reset' : tabName;
    DOM.authTabs.forEach(t => {
        const active = t.dataset.tab === tabHighlight;
        t.classList.toggle('bg-[rgb(2,4,3)]', active);
        t.classList.toggle('text-white', active);
        t.classList.toggle('text-gray-600', !active);
        t.classList.toggle('dark:text-gray-400', !active);
        t.classList.toggle('hover:bg-gray-200', !active);
        t.classList.toggle('dark:hover:bg-gray-600', !active);
    });
    DOM.authPanes.forEach(p => {
        const id = p.id;
        const visible = (id === 'auth-signin' && tabName === 'signin') ||
            (id === 'auth-signup' && tabName === 'signup') ||
            (id === 'auth-reset' && (tabName === 'reset' || tabName === 'reset-new'));
        p.classList.toggle('hidden', !visible);
    });
    const reqSection = document.getElementById('auth-reset-request-section');
    const setPwdSection = document.getElementById('auth-reset-set-password-section');
    if (reqSection && setPwdSection) {
        if (tabName === 'reset-new') {
            reqSection.classList.add('hidden');
            setPwdSection.classList.remove('hidden');
        } else {
            reqSection.classList.remove('hidden');
            setPwdSection.classList.add('hidden');
        }
    }
    showAuthError(DOM.authError);
    showAuthError(DOM.authSignupError);
    showAuthError(DOM.authResetError);
    if (DOM.authSignupSuccess) {
        DOM.authSignupSuccess.classList.add('hidden');
        DOM.authSignupSuccess.textContent = '';
    }
    if (DOM.authResetSuccess) {
        DOM.authResetSuccess.classList.add('hidden');
        DOM.authResetSuccess.textContent = '';
    }
}

function hasPasswordRecoveryHash() {
    try {
        if (getPasswordResetTokenFromUrl()) return true;
        const raw = (window.location.hash || '').replace(/^#/, '');
        if (!raw) return false;
        const params = new URLSearchParams(raw);
        return params.get('type') === 'recovery';
    } catch (_) {
        return false;
    }
}

function updateAuthButtonUI(user) {
    const btn = DOM.authButton;
    const btnMobile = DOM.authButtonMobile;
    const txt = DOM.authButtonText;
    const txtMobile = DOM.authButtonTextMobile;
    const iconDesktop = btn?.querySelector('.auth-btn-icon');
    const iconMobile = btnMobile?.querySelector('.auth-btn-icon-mobile');
    const show = !!authClient;
    if (btn) btn.style.display = show ? '' : 'none';
    if (btnMobile) btnMobile.style.display = show ? '' : 'none';
    const showSignedIn = user && !authRecoveryMode;
    if (showSignedIn) {
        const email = user.email || 'Signed in';
        if (txt) { txt.textContent = email; txt.classList.remove('hidden'); }
        if (txtMobile) { txtMobile.textContent = email; txtMobile.classList.remove('hidden'); }
        if (iconDesktop) iconDesktop.classList.add('hidden');
        if (iconMobile) iconMobile.classList.add('hidden');
        if (btn) { btn.classList.remove('w-10'); btn.classList.add('w-auto', 'px-3'); btn.title = 'Click to sign out'; }
        if (btnMobile) { btnMobile.classList.remove('w-10'); btnMobile.classList.add('w-auto', 'px-2'); btnMobile.title = 'Click to sign out'; }
    } else {
        if (txt) txt.classList.add('hidden');
        if (txtMobile) txtMobile.classList.add('hidden');
        if (iconDesktop) iconDesktop.classList.remove('hidden');
        if (iconMobile) iconMobile.classList.remove('hidden');
        if (btn) { btn.classList.add('w-10'); btn.classList.remove('w-auto', 'px-3'); btn.title = 'Sign in or create account'; }
        if (btnMobile) { btnMobile.classList.add('w-10'); btnMobile.classList.remove('w-auto', 'px-2'); btnMobile.title = 'Sign in or create account'; }
    }
}

function initAuth() {
    if (!initAuthClient()) {
        updateAuthButtonUI(null);
        return;
    }

    // Auth may redirect with ?error= / ?error_description= when the link is invalid or expired
    try {
        const params = new URLSearchParams(window.location.search);
        const err = params.get('error_description') || params.get('error');
        if (err) {
            if (DOM.authModal) DOM.authModal.classList.remove('hidden');
            switchAuthTab('reset');
            showAuthError(DOM.authResetError, decodeURIComponent(err.replace(/\+/g, ' ')));
            window.history.replaceState(null, '', window.location.pathname || '/');
        }
    } catch (_) { /* ignore */ }

    // Before async auth runs: recovery link uses #...&type=recovery — show only “set password”, not Sign In tab
    if (hasPasswordRecoveryHash()) {
        broadcastPasswordRecoveryUrlToOtherTabs();
        authRecoveryMode = true;
        switchAuthTab('reset-new');
        if (DOM.authModal) DOM.authModal.classList.remove('hidden');
        updateAuthButtonUI(null);
        loadDataForAnonymous();
    }

    authClient.auth.onAuthStateChange((event, session) => {
        updateAuthButtonUI(session?.user ?? null);
        if (event === 'PASSWORD_RECOVERY') {
            broadcastPasswordRecoveryUrlToOtherTabs();
            authRecoveryMode = true;
            if (DOM.authModal) DOM.authModal.classList.remove('hidden');
            switchAuthTab('reset-new');
        } else if (session?.user && !authRecoveryMode) {
            // TOKEN_REFRESHED fires right after SIGNED_IN; running a full merge twice causes a double list refresh.
            if (event !== 'TOKEN_REFRESHED') onSignedIn();
        } else if (!session?.user) {
            onSignedOut();
        }
    });

    // getSession runs before getUser so the client can parse the hash; authRecoveryMode is set synchronously from the hash above
    authClient.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) updateAuthButtonUI(session.user);
        return authClient.auth.getUser();
    }).then(({ data }) => {
        updateAuthButtonUI(data?.user ?? null);
        // Signed-in data load runs only from onAuthStateChange (SIGNED_IN / INITIAL_SESSION), not here — avoids a second onSignedIn after the first finishes.
        if (!data?.user) loadDataForAnonymous();
    });

    function onAuthButtonClick() {
        authClient.auth.getUser().then(({ data }) => {
            if (data?.user) {
                authClient.auth.signOut();
            } else if (DOM.authModal) { 
                DOM.authModal.classList.remove('hidden');
                switchAuthTab('signin');
            }
        });
    }

    [DOM.authButton, DOM.authButtonMobile].forEach(btn => {
        if (btn) btn.addEventListener('click', onAuthButtonClick);
    });

    function closeAuthModalAndMaybeCancelRecovery() {
        if (authRecoveryMode && authClient) {
            authRecoveryMode = false;
            authClient.auth.signOut();
            window.history.replaceState(null, '', window.location.pathname || '/');
            switchAuthTab('signin');
        }
        if (DOM.authModal) DOM.authModal.classList.add('hidden');
    }

    // Close auth modal
    if (DOM.closeAuthModal) {
        DOM.closeAuthModal.addEventListener('click', () => {
            closeAuthModalAndMaybeCancelRecovery();
        });
    }
    if (DOM.authModal) {
        DOM.authModal.addEventListener('click', (e) => {
            if (e.target === DOM.authModal) closeAuthModalAndMaybeCancelRecovery();
        });
    }

    // Auth tab switching
    if (DOM.authTabs) {
        DOM.authTabs.forEach(t => {
            t.addEventListener('click', () => {
                let tab = t.dataset.tab;
                if (tab === 'reset' && authRecoveryMode) tab = 'reset-new';
                switchAuthTab(tab);
            });
        });
    }

    // Sign in
    if (DOM.authSigninForm) {
        DOM.authSigninForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('auth-email')?.value?.trim();
            const password = document.getElementById('auth-password')?.value;
            if (!email || !password || !authClient) return;
            const signinAfterReset = document.getElementById('auth-signin-success-after-reset');
            if (signinAfterReset) signinAfterReset.classList.add('hidden');
            showAuthError(DOM.authError);
            try {
                const { data, error } = await authClient.auth.signInWithPassword({ email, password });
                if (error) throw error;
                if (DOM.authModal) DOM.authModal.classList.add('hidden');
            } catch (err) {
                showAuthError(DOM.authError, err.message || 'Sign in failed');
            }
        });
    }

    // Sign up
    if (DOM.authSignupForm) {
        DOM.authSignupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('auth-signup-email')?.value?.trim();
            const password = document.getElementById('auth-signup-password')?.value;
            if (!email || !password || !authClient) return;
            showAuthError(DOM.authSignupError);
            if (DOM.authSignupSuccess) DOM.authSignupSuccess.classList.add('hidden');
            try {
                const { data, error } = await authClient.auth.signUp({ email, password });
                if (error) throw error;
                if (DOM.authSignupSuccess) {
                    DOM.authSignupSuccess.textContent = 'Check your email to confirm your account.';
                    DOM.authSignupSuccess.classList.remove('hidden');
                }
            } catch (err) {
                showAuthError(DOM.authSignupError, err.message || 'Sign up failed');
            }
        });
    }

    // Reset password
    if (DOM.authResetForm) {
        DOM.authResetForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('auth-reset-email')?.value?.trim();
            if (!email || !authClient) return;
            showAuthError(DOM.authResetError);
            if (DOM.authResetSuccess) DOM.authResetSuccess.classList.add('hidden');
            try {
                const redirectTo = window.location.origin + (window.location.pathname || '/');
                await requestNeonPasswordReset(email, redirectTo);
                if (DOM.authResetSuccess) {
                    DOM.authResetSuccess.textContent = 'Check your email for the reset link.';
                    DOM.authResetSuccess.classList.remove('hidden');
                }
            } catch (err) {
                showAuthError(DOM.authResetError, err.message || 'Reset failed');
            }
        });
    }

    // Set new password (when user returns from reset link)
    if (DOM.authResetNewForm) {
        DOM.authResetNewForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const password = document.getElementById('auth-reset-new-password')?.value;
            const confirm = document.getElementById('auth-reset-new-confirm')?.value;
            if (!password || !confirm || !authClient) return;
            if (password !== confirm) {
                showAuthError(DOM.authResetNewError, 'Passwords do not match');
                return;
            }
            if (password.length < 6) {
                showAuthError(DOM.authResetNewError, 'Password must be at least 6 characters');
                return;
            }
            showAuthError(DOM.authResetNewError);
            if (DOM.authResetNewSuccess) DOM.authResetNewSuccess.classList.add('hidden');
            try {
                await completeNeonPasswordReset(password);
                try { await authClient.auth.signOut(); } catch (_) { /* ignore */ }
                authRecoveryMode = false;
                if (DOM.authResetNewSuccess) {
                    DOM.authResetNewSuccess.textContent = 'Password saved.';
                    DOM.authResetNewSuccess.classList.remove('hidden');
                }
                window.history.replaceState(null, '', window.location.pathname || '/');
                setTimeout(() => {
                    switchAuthTab('signin');
                    if (DOM.authTabsContainer) DOM.authTabsContainer.classList.remove('hidden');
                    const signinBanner = document.getElementById('auth-signin-success-after-reset');
                    if (signinBanner) {
                        signinBanner.textContent = 'Your new password is saved. Sign in below.';
                        signinBanner.classList.remove('hidden');
                    }
                    if (DOM.authModal) DOM.authModal.classList.remove('hidden');
                }, 1600);
            } catch (err) {
                showAuthError(DOM.authResetNewError, err.message || 'Update failed');
            }
        });
    }

}

// --- Cloud sync (Neon task_state) ---
let syncDebounceTimer = null;
let currentUserId = null;
let onSignedInPromise = null;
let tabFocusCloudSyncPromise = null;
let tabFocusVisibilityDebounceTimer = null;
const SYNC_DEBOUNCE_MS = 800;
const TAB_FOCUS_CLOUD_DEBOUNCE_MS = 120;

function getStorageKey(userId) {
    return userId ? `focusflow_data_${userId}` : 'focusflow_data';
}

function getEmptyTaskPayload() {
    return {
        tasks: [],
        completedTasks: [],
        canceledTasks: [],
        stats: { todayFocusTime: 0, tasksCompleted: 0, soundUsage: {} }
    };
}

/** Stable string for comparing task buckets + stats (skip DOM when unchanged after cloud merge). */
function snapshotTaskState(tasks, completedTasks, canceledTasks, stats) {
    return JSON.stringify({ tasks, completedTasks, canceledTasks, stats });
}

/** Read saved tasks/stats for a user id without mutating global `state`. */
function readStoragePayload(userId) {
    try {
        const savedData = localStorage.getItem(getStorageKey(userId));
        if (!savedData) return getEmptyTaskPayload();
        const parsedData = JSON.parse(savedData);
        if (parsedData && typeof parsedData === 'object') {
            return {
                tasks: parsedData.tasks || [],
                completedTasks: parsedData.completedTasks || [],
                canceledTasks: parsedData.canceledTasks || [],
                stats: parsedData.stats || { todayFocusTime: 0, tasksCompleted: 0, soundUsage: {} }
            };
        }
    } catch (error) {
        console.warn('Could not read storage payload:', error);
    }
    return getEmptyTaskPayload();
}

function getTaskTimestamp(task, bucket) {
    if (bucket === 'completed') return task.completedAt || 0;
    if (bucket === 'canceled') return task.canceledAt || 0;
    return task.updatedAt || task.createdAt || 0;
}

function mergeCloudWithLocal(cloud, local) {
    const mergeBucket = (localArr, cloudArr, bucket) => {
        const byId = {};
        (localArr || []).forEach(t => { byId[t.id] = t; });
        (cloudArr || []).forEach(t => {
            const existing = byId[t.id];
            if (!existing || getTaskTimestamp(t, bucket) > getTaskTimestamp(existing, bucket)) byId[t.id] = t;
        });
        return Object.values(byId);
    };

    const mergedTasks = mergeBucket(local?.tasks, cloud?.tasks, 'queued');
    const mergedCompleted = mergeBucket(local?.completedTasks, cloud?.completed_tasks, 'completed');
    const mergedCanceled = mergeBucket(local?.canceledTasks, cloud?.canceled_tasks, 'canceled');

    const completedIds = new Set(mergedCompleted.map(t => t.id));
    const canceledIds = new Set(mergedCanceled.map(t => t.id));
    const finalTasks = mergedTasks.filter(t => !completedIds.has(t.id) && !canceledIds.has(t.id));

    const completedMap = new Map(mergedCompleted.map(t => [t.id, t]));
    const canceledMap = new Map(mergedCanceled.map(t => [t.id, t]));
    const finalCompleted = [];
    const finalCanceled = [];
    for (const id of new Set([...completedMap.keys(), ...canceledMap.keys()])) {
        const c = completedMap.get(id);
        const t = canceledMap.get(id);
        if (c && t) {
            if ((c.completedAt || 0) >= (t.canceledAt || 0)) finalCompleted.push(c);
            else finalCanceled.push(t);
        } else if (c) finalCompleted.push(c);
        else finalCanceled.push(t);
    }

    const cStats = cloud?.stats || {};
    const lStats = local?.stats || {};
    const mergedStats = {
        todayFocusTime: Math.max(cStats.todayFocusTime || 0, lStats.todayFocusTime || 0),
        tasksCompleted: Math.max(cStats.tasksCompleted || 0, lStats.tasksCompleted || 0),
        soundUsage: { ...(lStats.soundUsage || {}), ...(cStats.soundUsage || {}) }
    };
    return { tasks: finalTasks, completedTasks: finalCompleted, canceledTasks: finalCanceled, stats: mergedStats };
}

async function pullFromCloud() {
    if (!authClient) return null;
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return null;
    const { data, error } = await authClient.from('task_state').select('*').eq('user_id', user.id).single();
    if (error && error.code !== 'PGRST116') {
        console.warn('Cloud pull failed:', error.message);
        return null;
    }
    return data;
}

async function pushToCloud() {
    if (!authClient) return;
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return;
    const payload = {
        user_id: user.id,
        tasks: state.tasks,
        completed_tasks: state.completedTasks,
        canceled_tasks: state.canceledTasks,
        stats: state.stats,
        updated_at: new Date().toISOString()
    };
    const { error } = await authClient.from('task_state').upsert(payload, { onConflict: 'user_id' });
    if (error) console.warn('Cloud push failed:', error.message);
}

function scheduleSyncToCloud() {
    if (!authClient) return;
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = setTimeout(() => {
        pushToCloud();
    }, SYNC_DEBOUNCE_MS);
}

function getAnonymousData() {
    try {
        const key = getStorageKey(null);
        const savedData = localStorage.getItem(key);
        if (savedData) {
            const parsed = JSON.parse(savedData);
            if (parsed && typeof parsed === 'object') {
                return {
                    tasks: parsed.tasks || [],
                    completedTasks: parsed.completedTasks || [],
                    canceledTasks: parsed.canceledTasks || [],
                    stats: parsed.stats || { todayFocusTime: 0, tasksCompleted: 0, soundUsage: {} }
                };
            }
        }
    } catch (_) {}
    return null;
}

async function onSignedIn() {
    if (onSignedInPromise) return onSignedInPromise;
    onSignedInPromise = (async () => {
        try {
            const { data: { user } } = await authClient.auth.getUser();
            if (!user) return;
            currentUserId = user.id;

            const anonymousData = getAnonymousData();
            const hadAnonymous =
                anonymousData &&
                (anonymousData.tasks?.length > 0 ||
                    anonymousData.completedTasks?.length > 0 ||
                    anonymousData.canceledTasks?.length > 0);

            const userLocal = readStoragePayload(user.id);
            let local = userLocal;
            if (hadAnonymous) {
                local = mergeCloudWithLocal(userLocal, anonymousData);
            }

            const cloud = await pullFromCloud();

            if (hadAnonymous) {
                try {
                    localStorage.removeItem(getStorageKey(null));
                } catch (_) {}
            }

            const merged = mergeCloudWithLocal(cloud, local);
            state.tasks = merged.tasks;
            state.completedTasks = merged.completedTasks;
            state.canceledTasks = merged.canceledTasks;
            state.stats = merged.stats;

            updateStats();
            if (state.activeTaskId && !state.tasks.find(t => t.id === state.activeTaskId)) {
                clearActiveTask();
            } else if (state.activeTaskId) {
                setActiveTask(state.activeTaskId);
            } else {
                saveToLocalStorage();
                updateTaskList();
            }
            pushToCloud();
        } finally {
            onSignedInPromise = null;
        }
    })();
    return onSignedInPromise;
}

function loadDataForAnonymous() {
    currentUserId = null;
    loadFromLocalStorage(null);
    updateTaskList();
    updateStats();
    if (state.activeTaskId && !state.tasks.find(t => t.id === state.activeTaskId)) clearActiveTask();
    else if (state.activeTaskId) setActiveTask(state.activeTaskId);
}

function onSignedOut() {
    currentUserId = null;
    loadFromLocalStorage(null);
    updateTaskList();
    updateStats();
    if (state.activeTaskId && !state.tasks.find(t => t.id === state.activeTaskId)) clearActiveTask();
    else if (state.activeTaskId) setActiveTask(state.activeTaskId);
}

async function syncFromCloudOnTabFocus() {
    if (!authClient) return;
    if (tabFocusCloudSyncPromise) return tabFocusCloudSyncPromise;
    tabFocusCloudSyncPromise = (async () => {
        try {
            const { data: { user } } = await authClient.auth.getUser();
            if (!user) return;
            const cloud = await pullFromCloud();
            if (!cloud) return;
            const local = {
                tasks: state.tasks,
                completedTasks: state.completedTasks,
                canceledTasks: state.canceledTasks,
                stats: state.stats
            };
            const merged = mergeCloudWithLocal(cloud, local);
            const before = snapshotTaskState(state.tasks, state.completedTasks, state.canceledTasks, state.stats);
            const after = snapshotTaskState(merged.tasks, merged.completedTasks, merged.canceledTasks, merged.stats);
            if (before === after) return;

            state.tasks = merged.tasks;
            state.completedTasks = merged.completedTasks;
            state.canceledTasks = merged.canceledTasks;
            state.stats = merged.stats;

            updateStats();
            if (state.activeTaskId && !state.tasks.find(t => t.id === state.activeTaskId)) {
                clearActiveTask();
            } else if (state.activeTaskId) {
                setActiveTask(state.activeTaskId);
            } else {
                saveToLocalStorage();
                updateTaskList();
            }
        } finally {
            tabFocusCloudSyncPromise = null;
        }
    })();
    return tabFocusCloudSyncPromise;
}

document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM Content Loaded');
    
    // Ensure all required DOM elements exist
    if (!DOM.loadingScreen || !DOM.loadingBar || !DOM.loadingText || !DOM.appContainer) {
        console.error('Required DOM elements not found');
        document.getElementById('app-container')?.classList.remove('hidden');
        return;
    }
    
    if (DOM.noTaskMessage && DOM.activeTaskDiv) {
        DOM.noTaskMessage.style.display = 'block';
        DOM.activeTaskDiv.style.display = 'none';
    }
    
    initializeApp();
    initAuth();
    preloadAudioFiles();
    initializeAudioContext();
    loadCompletionSound();
    
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState !== 'visible') return;
        initializeAudioContext();
        // Browsers sometimes fire `visible` twice when refocusing; debounce cloud sync only (not audio resume).
        clearTimeout(tabFocusVisibilityDebounceTimer);
        tabFocusVisibilityDebounceTimer = setTimeout(() => {
            tabFocusVisibilityDebounceTimer = null;
            syncFromCloudOnTabFocus();
        }, TAB_FOCUS_CLOUD_DEBOUNCE_MS);
    });
});

function preloadAudioFiles() {
    console.log('Starting audio preload...');
    let filesLoaded = 0;
    let filesFailed = 0;
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
    
    const safetyTimeout = setTimeout(() => {
        console.log('Safety timeout reached, showing app');
        DOM.loadingScreen.classList.add('fade-out');
        setTimeout(() => {
            DOM.loadingScreen.style.display = 'none';
            DOM.appContainer.classList.remove('hidden');
        }, 500);
    }, 10000); 

    const filesToLoad = AUDIO_FILES;
    
    if (filesToLoad.length === 0) {
        clearTimeout(safetyTimeout);
        DOM.loadingScreen.classList.add('fade-out');
        setTimeout(() => {
            DOM.loadingScreen.style.display = 'none';
            DOM.appContainer.classList.remove('hidden');
        }, 500);
        return;
    }
    
    filesToLoad.forEach(file => {
        const audio = new Audio();
        audio.src = file.path;
        audio.preload = 'auto';
        audio.loop = true;
        
        state.audioElements[file.id] = audio;
        
        audio.addEventListener('canplaythrough', () => {
            filesLoaded++;
            const progress = ((filesLoaded + filesFailed) / filesToLoad.length) * 100;
            DOM.loadingBar.style.width = `${progress}%`;
            DOM.loadingText.textContent = `${filesLoaded}/${filesToLoad.length} files loaded`;
            
            if ((filesLoaded + filesFailed) === filesToLoad.length) {
                clearTimeout(safetyTimeout);
                setTimeout(() => {
                    DOM.loadingScreen.classList.add('fade-out');
                    setTimeout(() => {
                        DOM.loadingScreen.style.display = 'none';
                        DOM.appContainer.classList.remove('hidden');
                    }, 500);
                }, 500);
            }
        });
        
        audio.addEventListener('error', (e) => {
            console.error(`Error loading audio file: ${file.path}`, e);
            filesFailed++;
            const progress = ((filesLoaded + filesFailed) / filesToLoad.length) * 100;
            DOM.loadingBar.style.width = `${progress}%`;
            DOM.loadingText.textContent = `${filesLoaded}/${filesToLoad.length} files loaded (${filesFailed} failed)`;
            
            delete state.audioElements[file.id];
            
            if ((filesLoaded + filesFailed) === filesToLoad.length) {
                clearTimeout(safetyTimeout);
                setTimeout(() => {
                    DOM.loadingScreen.classList.add('fade-out');
                    setTimeout(() => {
                        DOM.loadingScreen.style.display = 'none';
                        DOM.appContainer.classList.remove('hidden');
                    }, 500);
                }, 500);
            }
        });
    });
}

async function initializeApp() {
    console.log('Initializing app...');
    
    try {
        localStorage.setItem('test', 'test');
        localStorage.removeItem('test');
        await initAuthClient();
        currentUserId = null;
        loadFromLocalStorage(null);
    } catch (error) {
        console.warn('localStorage is not available:', error);
        state.tasks = [];
        state.completedTasks = [];
        state.canceledTasks = [];
        state.stats = {
            todayFocusTime: 0,
            tasksCompleted: 0,
            soundUsage: {}
        };
    }
    
    setupEventListeners();
    updateTaskList();
    updateStats();
    
    if (state.activeTaskId && state.tasks.find(t => t.id === state.activeTaskId)) {
        setActiveTask(state.activeTaskId);
    } else {
        clearActiveTask();
    }
    
    try {
        initializeSoundMixer();
    } catch (error) {
        console.error('Error initializing sound mixer:', error);
    }

    setupLocalMusicHandlers();
    setupTabs();
    setupYouTubePlayer();
}

function setupLocalMusicHandlers() {
    const dropZone = document.getElementById('local-music-drop-zone');
    const fileInput = document.getElementById('local-music-input');
    if (!dropZone || !fileInput) return;

    fileInput.addEventListener('change', (e) => handleLocalMusicFiles(e.target.files));
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('border-[rgb(2,4,3)]', 'dark:border-[rgb(2,4,3)]');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('border-[rgb(2,4,3)]', 'dark:border-[rgb(2,4,3)]'));
    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('border-[rgb(2,4,3)]', 'dark:border-[rgb(2,4,3)]');
        handleLocalMusicFiles(e.dataTransfer.files);
    });
    dropZone.addEventListener('click', () => fileInput.click());

    const playBtn = document.getElementById('local-music-play-btn');
    const stopBtn = document.getElementById('local-music-stop-btn');
    if (playBtn) playBtn.addEventListener('click', () => {
        if (localMusicFiles.length > 0) {
            if (isLocalMusicPlaying && localMusicPlayer && !localMusicPlayer.paused) {
                localMusicPlayer.pause();
                isLocalMusicPlaying = false;
            } else {
                playLocalMusic(0);
            }
        }
    });
    if (stopBtn) stopBtn.addEventListener('click', stopLocalMusic);

    const localSlider = document.querySelector('.channel-slider[data-sound="local-music"]');
    if (localSlider) {
        localSlider.addEventListener('input', function() {
            const channelVol = parseInt(this.value) / 100;
            const masterVol = (parseInt(DOM.volumeControl?.value) || 50) / 100;
            if (localMusicPlayer) {
                localMusicPlayer.volume = channelVol * masterVol || 0.01;
                updateSliderValue(this);
            }
        });
    }
}

function handleLocalMusicFiles(files) {
    const audioExtensions = /\.(mp3|wav|ogg|m4a|aac|flac|webm)(\?|$)/i;
    localMusicFiles = Array.from(files).filter(file =>
        file.type.startsWith('audio/') || audioExtensions.test(file.name || '')
    );

    if (localMusicFiles.length > 0) {
        stopAudio();

        const localMusicControl = document.getElementById('local-music-info');
        localMusicControl.classList.remove('hidden');

        const slider = localMusicControl.querySelector('.channel-slider');
        if (slider) {
            slider.value = parseInt(DOM.volumeControl?.value) || 50;
            updateSliderValue(slider);
        }

        const fileNameDisplay = document.getElementById('current-file-name');
        if (fileNameDisplay) fileNameDisplay.textContent = localMusicFiles[0].name || 'Track';

        playLocalMusic(0);
    }
}

function playLocalMusic(index) {
    if (index >= localMusicFiles.length) index = 0;

    const item = localMusicFiles[index];
    const blob = item.blob || item;
    const url = URL.createObjectURL(blob);

    if (localMusicPlayer) {
        localMusicPlayer.pause();
        URL.revokeObjectURL(localMusicPlayer.src);
    }

    const slider = document.querySelector('.channel-slider[data-sound="local-music"]');
    const channelVol = (slider ? parseInt(slider.value) : 50) / 100;
    const masterVol = (parseInt(DOM.volumeControl?.value) ?? 50) / 100;
    const volume = channelVol * masterVol;

    localMusicPlayer = new Audio(url);
    localMusicPlayer.volume = volume;
    isLocalMusicPlaying = true;
    localMusicPlayer.addEventListener('ended', () => playNextLocalMusic(index));

    initializeAudioContext();
    localMusicPlayer.play()
        .catch(error => console.error('Error playing local music (try clicking Play):', error));
}

function playNextLocalMusic(currentIndex) {
    const nextIndex = (currentIndex + 1) % localMusicFiles.length;
    playLocalMusic(nextIndex);
}

function stopLocalMusic() {
    if (localMusicPlayer) {
        localMusicPlayer.pause();
        localMusicPlayer.currentTime = 0;
        URL.revokeObjectURL(localMusicPlayer.src);
        localMusicPlayer = null;
    }
    isLocalMusicPlaying = false;
}

function playPresetMix(mixId) {
    stopAudio(); // Stop any currently playing sounds
    
    const preset = presetMixes[mixId];
    if (!preset) {
        console.error('Preset mix not found: ' + mixId);
        return;
    }
    
    console.log('Playing preset mix: ' + mixId);
    
    preset.sounds.forEach((soundId, index) => {
        const checkbox = document.querySelector(`.sound-checkbox[data-sound="${soundId}"]`);
        if (checkbox && sounds[soundId]) {
            const volume = preset.volumes[index] / 100 || 0.5;
            sounds[soundId].volume = volume * (parseInt(DOM.volumeControl.value) / 100);
            sounds[soundId].play().catch(e => console.error(`Error playing ${soundId}:`, e));
            activeSounds.add(soundId);
            checkbox.checked = true;
        }
    });

    // Update active class on preset button
    const presetButton = document.querySelector(`.preset-mix-btn[data-preset="${mixId}"]`);
    if (presetButton) {
        document.querySelectorAll('.preset-mix-btn').forEach(btn => btn.classList.remove('active'));
        presetButton.classList.add('active');
    }
}

function playAudio(audioId) {
    if (isLocalMusicPlaying) return;
    
    // Check if it's a preset mix
    if (audioId.startsWith('mix_')) {
        playPresetMix(audioId);
        return;
    }

    // This function is now just for single sounds or presets
    stopAudio(); // Stop everything else

    const audio = sounds[audioId];
    if (!audio) {
        console.error(`Audio file not found: ${audioId}`);
        return;
    }

    const volume = parseInt(DOM.volumeControl.value) / 100;
    audio.volume = volume;
    audio.play().catch(e => console.error('Error playing audio:', e));
    activeSounds.add(audioId); // Use the Set
    
    const checkbox = document.querySelector(`.sound-checkbox[data-sound="${audioId}"]`);
    if(checkbox) checkbox.checked = true;
}

function stopAudio() {
    // Stop all sounds from the mixer
    activeSounds.forEach(soundName => {
        if(sounds[soundName]) {
            sounds[soundName].pause();
            sounds[soundName].currentTime = 0;
        }
    });
    activeSounds.clear();

    // Reset checkboxes (optional, but good for consistency)
    document.querySelectorAll('.sound-checkbox').forEach(checkbox => {
        checkbox.checked = false;
    });

    // Stop local music if it's playing
    if (isLocalMusicPlaying) {
        stopLocalMusic();
    }

    // Stop YouTube if it's playing
    if (youtubePlayer && typeof youtubePlayer.pauseVideo === 'function') {
        try { youtubePlayer.pauseVideo(); youtubePlayer.seekTo(0); } catch (_) {}
        isYoutubePlaying = false;
    }
    const youtubeIframe = document.getElementById('youtube-iframe');
    if (youtubeIframe) youtubeIframe.src = '';
}


function setGlobalVolume(volume) {
    if (localMusicPlayer) {
        localMusicPlayer.volume = volume;
        const localMusicSlider = document.querySelector('.channel-slider[data-sound="local-music"]');
        if (localMusicSlider) {
            localMusicSlider.value = volume * 100;
            updateSliderValue(localMusicSlider);
        }
    }
    
    // Set volume for all active mixer sounds
    activeSounds.forEach(soundName => {
        if (sounds[soundName]) {
            sounds[soundName].volume = volume;
        }
    });
}

function setupEventListeners() {
    DOM.taskForm.addEventListener('submit', handleTaskFormSubmit);
    DOM.taskSoundInput?.addEventListener('change', toggleTaskLocalMusicSection);
    if (DOM.taskLocalMusicBtn) DOM.taskLocalMusicBtn.addEventListener('click', () => DOM.taskLocalMusicInput?.click());
    DOM.taskLocalMusicInput?.addEventListener('change', (e) => {
        const files = e.target.files;
        if (files?.length) {
            pendingTaskLocalMusicFiles = Array.from(files);
            if (DOM.taskLocalMusicLabel) DOM.taskLocalMusicLabel.textContent = `${files.length} file(s) selected`;
        }
    });
    DOM.startTaskButton.addEventListener('click', startTask);
    DOM.pauseTaskButton.addEventListener('click', pauseTask);
    DOM.resumeTaskButton.addEventListener('click', resumeTask);
    DOM.finishTaskButton.addEventListener('click', finishTask);
    DOM.cancelTaskButton.addEventListener('click', cancelTask);
    DOM.nextTaskButton.addEventListener('click', startNextTask);
    DOM.takeBreakButton.addEventListener('click', startBreak);
    DOM.endSessionButton.addEventListener('click', endSession);
    if (DOM.add5MinButton) DOM.add5MinButton.addEventListener('click', () => continueTaskWithExtraTime(5));
    if (DOM.add10MinButton) DOM.add10MinButton.addEventListener('click', () => continueTaskWithExtraTime(10));
    if (DOM.add15MinButton) DOM.add15MinButton.addEventListener('click', () => continueTaskWithExtraTime(15));
    if (DOM.add25MinButton) DOM.add25MinButton.addEventListener('click', () => continueTaskWithExtraTime(25));
    DOM.endBreakButton.addEventListener('click', endBreak);
    DOM.statsButton.addEventListener('click', toggleStatsModal);
    DOM.statsButtonMobile.addEventListener('click', toggleStatsModal);
    DOM.closeStatsButton.addEventListener('click', toggleStatsModal);
    DOM.volumeControl.addEventListener('input', adjustVolume);
    DOM.volumeUpButton.addEventListener('click', increaseVolume);
    DOM.volumeDownButton.addEventListener('click', decreaseVolume);
    DOM.muteButton.addEventListener('click', toggleMute);
    DOM.taskSearchInput.addEventListener('input', handleSearchInput);
    DOM.taskSearchInput.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            const searchTerm = this.value.trim();
            if (!searchTerm) return;
            const visibleTasks = Array.from(DOM.taskList.querySelectorAll('li[data-id]')).filter(item => item.style.display !== 'none').length;
            if (visibleTasks === 0) {
                const storedSearchTerm = searchTerm;
                this.value = '';
                filterTaskList('');
                openCreateTaskModal();
                setTimeout(() => {
                    DOM.taskNameInput.value = storedSearchTerm;
                }, 0);
            }
        }
    });

    DOM.menuToggle.addEventListener('click', toggleSidebar);
    DOM.sidebarOverlay.addEventListener('click', toggleSidebar);
    DOM.addTaskButton.addEventListener('click', openCreateTaskModal);
    DOM.closeCreateTaskFormButton.addEventListener('click', closeCreateTaskModal);
    DOM.taskList.addEventListener('click', handleTaskListClick);
    document.getElementById('add-first-task')?.addEventListener('click', () => openCreateTaskModal());
    document.getElementById('add-task-header')?.addEventListener('click', openCreateTaskModal);
    document.getElementById('add-task-header-mobile')?.addEventListener('click', openCreateTaskModal);
    
    // Clear all tasks event listeners
    DOM.clearAllTasksButton?.addEventListener('click', openClearAllTasksModal);
    DOM.confirmClearAllTasks?.addEventListener('click', clearAllTasks);
    DOM.cancelClearAllTasks?.addEventListener('click', closeClearAllTasksModal);
}

function toggleSidebar() {
    DOM.sidebar.classList.toggle('-translate-x-full');
    DOM.sidebarOverlay.classList.toggle('hidden');
    document.body.style.overflow = DOM.sidebar.classList.contains('-translate-x-full') ? '' : 'hidden';
}

function openLocalMusicDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(LOCAL_MUSIC_DB, 1);
        req.onerror = () => reject(req.error);
        req.onsuccess = () => resolve(req.result);
        req.onupgradeneeded = (e) => {
            e.target.result.createObjectStore(LOCAL_MUSIC_STORE, { keyPath: 'taskId' });
        };
    });
}

async function saveTaskLocalMusic(taskId, files) {
    if (!files || files.length === 0) return;
    const db = await openLocalMusicDB();
    const entries = await Promise.all(Array.from(files).map(async (file) => ({
        name: file.name,
        type: file.type,
        buffer: await file.arrayBuffer()
    })));
    return new Promise((resolve, reject) => {
        const tx = db.transaction(LOCAL_MUSIC_STORE, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.objectStore(LOCAL_MUSIC_STORE).put({ taskId, files: entries });
    });
}

async function loadTaskLocalMusic(taskId) {
    const db = await openLocalMusicDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(LOCAL_MUSIC_STORE, 'readonly');
        const req = tx.objectStore(LOCAL_MUSIC_STORE).get(taskId);
        req.onsuccess = () => {
            const files = req.result?.files || null;
            if (!files) return resolve(null);
            const blobs = files.map(f => new Blob([f.buffer], { type: f.type }));
            resolve(files.map((f, i) => ({ name: f.name, type: f.type, blob: blobs[i] })));
        };
        req.onerror = () => reject(req.error);
    });
}

async function deleteTaskLocalMusic(taskId) {
    const db = await openLocalMusicDB();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(LOCAL_MUSIC_STORE, 'readwrite');
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.objectStore(LOCAL_MUSIC_STORE).delete(taskId);
    });
}

async function loadAndPlayTaskLocalMusic(taskId) {
    const entries = await loadTaskLocalMusic(taskId);
    if (!entries || entries.length === 0) return;
    localMusicFiles = entries;
    stopAudio();
    const localMusicControl = document.getElementById('local-music-info');
    localMusicControl?.classList.remove('hidden');
    const slider = localMusicControl?.querySelector('.channel-slider');
    if (slider) {
        slider.value = parseInt(DOM.volumeControl?.value) || 50;
        updateSliderValue(slider);
    }
    const fileNameDisplay = document.getElementById('current-file-name');
    if (fileNameDisplay) fileNameDisplay.textContent = entries[0].name || 'Track';
    document.querySelectorAll('.tab-pane').forEach(p => p.classList.add('hidden'));
    document.querySelectorAll('.tab-button').forEach(btn => {
        btn.classList.remove('active', 'bg-[rgb(2,4,3)]', 'text-white');
        btn.classList.add('text-gray-600', 'dark:text-gray-300');
        btn.style.setProperty('--after-opacity', '0');
    });
    const localTabBtn = document.querySelector('.tab-button[data-tab="local-files"]');
    const localTabPane = document.getElementById('local-files-tab');
    if (localTabBtn) {
        localTabBtn.classList.add('active', 'bg-[rgb(2,4,3)]', 'text-white');
        localTabBtn.classList.remove('text-gray-600', 'dark:text-gray-300');
        localTabBtn.style.setProperty('--after-opacity', '1');
    }
    if (localTabPane) localTabPane.classList.remove('hidden');
    playLocalMusic(0);
}

function toggleTaskLocalMusicSection() {
    const section = DOM.taskLocalMusicSection;
    const sound = DOM.taskSoundInput?.value;
    if (section) {
        section.classList.toggle('hidden', sound !== 'local_music');
        if (sound !== 'local_music') pendingTaskLocalMusicFiles = [];
    }
}

function openCreateTaskModal() {
    editTaskId = null;
    DOM.taskForm.reset();
    toggleTaskLocalMusicSection();
    DOM.createTaskFormContainer.classList.remove('hidden');
    DOM.createTaskFormContainer.querySelector('h2').textContent = 'Create New Task';
    DOM.taskForm.querySelector('button[type="submit"]').textContent = 'Add Task';
    DOM.taskNameInput.focus();
}

function closeCreateTaskModal() {
    DOM.createTaskFormContainer.classList.add('hidden');
    DOM.taskForm.reset();
    editTaskId = null;
    pendingTaskLocalMusicFiles = [];
    if (DOM.taskLocalMusicLabel) DOM.taskLocalMusicLabel.textContent = 'Select music files';
    DOM.createTaskFormContainer.querySelector('h2').textContent = 'Create New Task';
    DOM.taskForm.querySelector('button[type="submit"]').textContent = 'Add Task';
}

async function handleTaskFormSubmit(e) {
    e.preventDefault();
    const taskName = DOM.taskNameInput.value.trim();
    const taskTime = parseInt(DOM.taskTimeInput.value);
    const taskSound = DOM.taskSoundInput.value;
    const taskYoutubeUrl = DOM.taskYoutubeUrlInput ? DOM.taskYoutubeUrlInput.value.trim() : '';
    if (!taskName || !taskTime || taskTime <= 0) return;

    if (taskSound === 'local_music' && !editTaskId && pendingTaskLocalMusicFiles.length === 0) {
        alert('Please select music files for this task.');
        return;
    }

    const youtubeUrl = taskYoutubeUrl && extractYouTubeId(taskYoutubeUrl) ? taskYoutubeUrl : null;
    let taskId;

    if (editTaskId) {
        const task = state.tasks.find(t => t.id === editTaskId);
        if (task) {
            task.name = taskName;
            task.duration = taskTime;
            task.sound = taskSound;
            task.youtubeUrl = youtubeUrl;
            task.updatedAt = Date.now();
            taskId = task.id;
            if (taskSound !== 'local_music') await deleteTaskLocalMusic(taskId);
            if (state.activeTaskId === editTaskId) setActiveTask(editTaskId);
        }
    } else {
        taskId = Date.now().toString();
        const newTask = {
            id: taskId,
            name: taskName,
            duration: taskTime,
            sound: taskSound,
            youtubeUrl: youtubeUrl,
            createdAt: Date.now()
        };
        state.tasks.push(newTask);
        if (!state.activeTaskId) setActiveTask(newTask.id);
    }

    if (taskSound === 'local_music' && pendingTaskLocalMusicFiles.length > 0) {
        await saveTaskLocalMusic(taskId, pendingTaskLocalMusicFiles);
    }
    pendingTaskLocalMusicFiles = [];

    saveToLocalStorage();
    updateTaskList();
    closeCreateTaskModal();
    if (window.innerWidth < 768 && !DOM.sidebar.classList.contains('-translate-x-full')) {
        toggleSidebar();
    }
}

function handleTaskListClick(e) {
    const startButton = e.target.closest('.start-button');
    const editButton = e.target.closest('.edit-button');
    const deleteButton = e.target.closest('.delete-button');
    const playYoutubeButton = e.target.closest('.play-youtube-button');
    const taskItem = e.target.closest('.task-item');

    const playLocalMusicButton = e.target.closest('.play-local-music-button');
    if (playLocalMusicButton) {
        const taskId = playLocalMusicButton.dataset.id;
        loadAndPlayTaskLocalMusic(taskId);
        if (window.innerWidth < 768 && !DOM.sidebar.classList.contains('-translate-x-full')) toggleSidebar();
        return;
    }
    if (playYoutubeButton) {
        const taskId = playYoutubeButton.dataset.id;
        const task = state.completedTasks.find(t => t.id === taskId) || state.canceledTasks.find(t => t.id === taskId) || state.tasks.find(t => t.id === taskId);
        if (task && task.youtubeUrl) {
            loadTaskYouTubeVideo(task.youtubeUrl);
            if (window.innerWidth < 768 && !DOM.sidebar.classList.contains('-translate-x-full')) toggleSidebar();
        }
        return;
    }
    if (startButton) {
        setActiveTask(startButton.dataset.id);
        startTask();
        if (window.innerWidth < 768 && !DOM.sidebar.classList.contains('-translate-x-full')) toggleSidebar();
        return;
    }
    if (editButton) {
        openEditTaskModal(editButton.dataset.id);
        return;
    }
    if (deleteButton) {
        const taskId = deleteButton.dataset.id;
        if (taskItem.classList.contains('completed')) deleteCompletedTask(taskId);
        else if (taskItem.classList.contains('canceled')) deleteCanceledTask(taskId);
        else deleteTask(taskId);
        return;
    }
    if (taskItem && !taskItem.classList.contains('active') && !taskItem.classList.contains('completed') && !taskItem.classList.contains('canceled')) {
        setActiveTask(taskItem.dataset.id);
        if (window.innerWidth < 768 && !DOM.sidebar.classList.contains('-translate-x-full')) toggleSidebar();
    }
}

function handleSearchInput(e) {
    filterTaskList(e.target.value.toLowerCase().trim());
}

function filterTaskList(searchTerm) {
    const taskItems = DOM.taskList.querySelectorAll('li[data-id]');
    let visibleTasks = 0;

    taskItems.forEach(item => {
        const taskName = item.querySelector('h3')?.textContent.toLowerCase() || '';
        const isMatch = taskName.includes(searchTerm);
        item.style.display = isMatch ? '' : 'none';
        if (isMatch) visibleTasks++;
    });

    if (visibleTasks === 0 && searchTerm !== '') {
        DOM.emptyTaskList.innerHTML = `<p>No tasks found matching "${searchTerm}"</p>`;
        DOM.emptyTaskList.classList.remove('hidden');
    } else if (state.tasks.length === 0 && state.completedTasks.length === 0 && state.canceledTasks.length === 0) {
        DOM.emptyTaskList.innerHTML = `<p>For feature requests, contact <a href="https://x.com/nikhilgohil11" target="_blank" class="text-[rgb(18, 105, 227)] dark:text-[rgb(3, 21, 111)] hover:underline">@nikhilgohil11</a> or <a href="https://x.com/VikasGohil2" target="_blank" class="text-[rgb(18, 105, 227)] dark:text-[rgb(3, 21, 111)] hover:underline">@VikasGohil2</a></p>`;
        DOM.emptyTaskList.classList.remove('hidden');
    } else {
        DOM.emptyTaskList.classList.add('hidden');
    }

    const completedDivider = DOM.taskList.querySelector('.task-divider.completed-divider');
    const canceledDivider = DOM.taskList.querySelector('.task-divider.canceled-divider');
    if (completedDivider) completedDivider.style.display = state.completedTasks.length > 0 ? '' : 'none';
    if (canceledDivider) canceledDivider.style.display = state.canceledTasks.length > 0 ? '' : 'none';
}

function updateTaskList() {
    DOM.taskList.innerHTML = '';
    const searchTerm = DOM.taskSearchInput.value.toLowerCase().trim();

    state.tasks.forEach(task => DOM.taskList.appendChild(createTaskListItem(task, 'queued')));

    if (state.completedTasks.length > 0) {
        const completedDivider = document.createElement('li');
        completedDivider.className = 'task-divider completed-divider';
        completedDivider.innerHTML = 'Completed Tasks';
        DOM.taskList.appendChild(completedDivider);
        state.completedTasks.slice(0, 10).forEach(task => DOM.taskList.appendChild(createTaskListItem(task, 'completed')));
    }

    if (state.canceledTasks.length > 0) {
        const canceledDivider = document.createElement('li');
        canceledDivider.className = 'task-divider canceled-divider';
        canceledDivider.innerHTML = 'Canceled Tasks';
        DOM.taskList.appendChild(canceledDivider);
        state.canceledTasks.slice(0, 5).forEach(task => DOM.taskList.appendChild(createTaskListItem(task, 'canceled')));
    }

    filterTaskList(searchTerm);
}

function createTaskListItem(task, type) {
    const li = document.createElement('li');
    li.className = `task-item p-3 rounded-lg transition-colors duration-200 ${type}`;
    li.dataset.id = task.id;

    if (type === 'queued' && task.id === state.activeTaskId) {
        li.classList.add('active', 'bg-blue-100', 'dark:bg-blue-900/50');
    } else {
         li.classList.add('hover:bg-gray-100', 'dark:hover:bg-gray-700/50');
    }

    const soundIcon = task.sound !== 'none' && task.sound !== 'local_music' ? `<i class="fas fa-music mr-1 text-gray-500"></i>${findAudioName(task.sound)}` : '';
    const youtubeBadge = task.youtubeUrl ? `<span><i class="fab fa-youtube mr-1 text-red-500"></i>YouTube</span>` : '';
    const localMusicBadge = task.sound === 'local_music' ? `<span><i class="fas fa-music mr-1 text-[rgb(2,4,3)]"></i>Local Music</span>` : '';
    const durationInfo = type === 'queued' ? `<i class="far fa-clock mr-1"></i>${task.duration} min` : '';
    let statusIcon = '', timestamp = '';

    if (type === 'completed') {
        statusIcon = `<i class="far fa-check-circle text-green-500 mr-1"></i>`;
        timestamp = `Completed ${new Date(task.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } else if (type === 'canceled') {
        statusIcon = `<i class="fas fa-ban text-red-500 mr-1"></i>`;
        timestamp = `Canceled ${new Date(task.canceledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    }
            
    li.innerHTML = `
        <div class="flex items-center justify-between w-full">
            <div class="flex-1 min-w-0">
                <h3 class="font-medium truncate ${task.id === state.activeTaskId ? 'text-[rgb(2,4,3)] dark:text-[rgb(2,4,3)]' : 'text-gray-800 dark:text-gray-200'}">${task.name}</h3>
                <div class="task-details flex items-center flex-wrap gap-x-3 text-xs mt-1 text-gray-500 dark:text-gray-400">
                    ${statusIcon ? `<span>${statusIcon}${timestamp}</span>` : ''}
                    ${durationInfo ? `<span>${durationInfo}</span>` : ''}
                    ${soundIcon ? `<span class="truncate max-w-[100px]">${soundIcon}</span>` : ''}
                    ${youtubeBadge}
                    ${localMusicBadge}
                </div>
            </div>
            <div class="task-actions flex items-center flex-shrink-0 ml-2">
                ${(type === 'completed' || type === 'canceled') && task.youtubeUrl ? `
                    <button title="Play YouTube" class="play-youtube-button p-2 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900 rounded-full" data-id="${task.id}"><i class="fab fa-youtube fa-sm"></i></button>
                ` : ''}
                ${(type === 'completed' || type === 'canceled') && task.sound === 'local_music' ? `
                    <button title="Play Local Music" class="play-local-music-button p-2 text-[rgb(2,4,3)] hover:bg-[rgb(2,4,3)]/10 dark:hover:bg-[rgb(2,4,3)]/20 rounded-full" data-id="${task.id}"><i class="fas fa-music fa-sm"></i></button>
                ` : ''}
                ${type === 'queued' && task.id !== state.activeTaskId ? `
                    <button title="Start Task" class="start-button p-2 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900 rounded-full" data-id="${task.id}"><i class="fas fa-play fa-sm"></i></button>
                    <button title="Edit Task" class="edit-button p-2 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900 rounded-full" data-id="${task.id}"><i class="fas fa-pen fa-sm"></i></button>
                ` : ''}
                <button title="Delete Task" class="delete-button p-2 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900 rounded-full" data-id="${task.id}"><i class="fas fa-trash-alt fa-sm"></i></button>
            </div>
        </div>
    `;
    return li;
}

function findAudioName(audioId) {
    if (audioId === 'local_music') return 'Local Music';
    if (audioId.startsWith('mix_')) {
        const mixName = audioId.replace('mix_', '');
        return mixName.charAt(0).toUpperCase() + mixName.slice(1) + ' Mix';
    }
    const audio = AUDIO_FILES.find(a => a.id === audioId);
    return audio ? audio.name : 'Sound';
}

function setActiveTask(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;

    state.activeTaskId = taskId;
    DOM.activeTaskName.textContent = task.name;
    DOM.timerDisplay.textContent = formatTime(task.duration * 60);
    DOM.timerBar.style.width = '100%';
    DOM.noTaskMessage.style.display = 'none';
    DOM.activeTaskDiv.style.display = 'flex';
    
    updateTaskList();
    
    state.timerRunning = false;
    state.isPaused = false;
    state.remainingTime = task.duration * 60;
    state.timerStart = null;
    state.timerPausedAt = null;
    
    updateTimerDisplay();
    
    DOM.startTaskButton.classList.remove('hidden');
    DOM.pauseTaskButton.classList.add('hidden');
    DOM.resumeTaskButton.classList.add('hidden');
    
    // ***MODIFIED***: Stop audio and prepare checkboxes without playing sound.
    // The sound will only be played when the user clicks 'Start'.
    stopAudio(); 
    
    // Uncheck all sound checkboxes
    document.querySelectorAll('.sound-checkbox').forEach(checkbox => {
        checkbox.checked = false;
    });

    // Check the boxes for the task's sound setting, but don't play.
    const soundId = task.sound;
    if (soundId && soundId !== 'none') {
        if (soundId.startsWith('mix_')) {
            const preset = presetMixes[soundId];
            if (preset) {
                preset.sounds.forEach(soundName => {
                    const checkbox = document.querySelector(`[data-sound="${soundName}"]`);
                    if (checkbox) checkbox.checked = true;
                });
            }
        } else {
            const checkbox = document.querySelector(`[data-sound="${soundId}"]`);
            if (checkbox) checkbox.checked = true;
        }
    }
    // End of modification
    
    saveToLocalStorage();
}

function updateSoundCheckboxes(soundId) {
    stopAudio(); // Stop any current sounds before setting the new one
    if (!soundId || soundId === 'none') return;
    
    playAudio(soundId); // This will handle presets and single sounds
}

function clearActiveTask() {
    state.activeTaskId = null;
    state.timerRunning = false;
    state.isPaused = false;
    state.remainingTime = 0;
    state.timerStart = null;
    state.timerPausedAt = null;
    
    DOM.timerDisplay.textContent = '00:00';
    DOM.noTaskMessage.style.display = 'block';
    DOM.activeTaskDiv.style.display = 'none';
    
    updateTaskList();
    
    DOM.startTaskButton.classList.remove('hidden');
    DOM.pauseTaskButton.classList.add('hidden');
    DOM.resumeTaskButton.classList.add('hidden');
    
    stopAudio();
    saveToLocalStorage();
}

function deleteTask(taskId) {
    if (taskId === state.activeTaskId) clearActiveTask();
    state.tasks = state.tasks.filter(task => task.id !== taskId);
    deleteTaskLocalMusic(taskId).catch(() => {});
    saveToLocalStorage();
    updateTaskList();
}

function openClearAllTasksModal() {
    // Only show modal if there are tasks to clear
    if (state.tasks.length === 0) {
        return;
    }
    DOM.clearAllTasksModal.classList.remove('hidden');
}

function closeClearAllTasksModal() {
    DOM.clearAllTasksModal.classList.add('hidden');
}

function clearAllTasks() {
    // Clear any active task first
    if (state.activeTaskId) {
        clearActiveTask();
    }
    
    // Clear all tasks in the queue
    state.tasks = [];
    
    // Save to localStorage
    saveToLocalStorage();
    
    // Update the task list display
    updateTaskList();
    
    // Close the modal
    closeClearAllTasksModal();
    
    // Show a brief success message
    showClearAllSuccessMessage();
}

function showClearAllSuccessMessage() {
    // Create a temporary success message
    const successMessage = document.createElement('div');
    successMessage.className = 'fixed top-4 right-4 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg z-50 animate__animated animate__fadeInRight';
    successMessage.innerHTML = '<i class="fas fa-check mr-2"></i>All tasks cleared successfully';
    
    document.body.appendChild(successMessage);
    
    // Remove the message after 3 seconds
    setTimeout(() => {
        successMessage.classList.add('animate__fadeOutRight');
        setTimeout(() => {
            if (successMessage.parentNode) {
                successMessage.parentNode.removeChild(successMessage);
            }
        }, 300);
    }, 3000);
}

function startTask() {
    if (!state.activeTaskId) return;
    const task = state.tasks.find(t => t.id === state.activeTaskId);
    if (!task) return;
    
    DOM.startTaskButton.classList.add('hidden');
    DOM.pauseTaskButton.classList.remove('hidden');
    DOM.resumeTaskButton.classList.add('hidden');
    
    if (!state.isPaused) {
        state.remainingTime = task.duration * 60;
        state.timerStart = Date.now();
        state.timerPausedAt = null;
    } else {
        if (state.timerPausedAt && state.timerStart) {
            const pausedDuration = Date.now() - state.timerPausedAt;
            state.timerStart += pausedDuration;
            state.timerPausedAt = null;
        }
    }
    
    // Play task's sound, local music, or YouTube if defined (first match wins).
    if (task.youtubeUrl) {
        loadTaskYouTubeVideo(task.youtubeUrl);
    } else if (task.sound === 'local_music') {
        loadAndPlayTaskLocalMusic(task.id);
    } else if (task.sound && task.sound !== 'none') {
        updateSoundCheckboxes(task.sound);
    }
    
    state.isPaused = false;
    startTimerInterval();
}

function pauseTask() {
    if (!state.timerInterval) return;
    clearInterval(state.timerInterval);
    state.timerInterval = null;
    state.isPaused = true;
    state.timerPausedAt = Date.now();
    
    pauseAudio(); // New function to just pause, not stop/clear
    
    DOM.pauseTaskButton.classList.add('hidden');
    DOM.resumeTaskButton.classList.remove('hidden');
}

function resumeTask() {
    if (!state.isPaused) return;
    
    resumeAudio(); // New function to resume paused audio
    
    DOM.resumeTaskButton.classList.add('hidden');
    DOM.pauseTaskButton.classList.remove('hidden');
    
    if (state.timerPausedAt && state.timerStart) {
        const pausedDuration = Date.now() - state.timerPausedAt;
        state.timerStart += pausedDuration;
        state.timerPausedAt = null;
    }
    state.isPaused = false;
    startTimerInterval();
}

function startTimerInterval() {
    if (state.timerInterval) clearInterval(state.timerInterval);
    const task = state.tasks.find(t => t.id === state.activeTaskId);
    if (!task) return;
    const totalSeconds = task.duration * 60;

    state.timerInterval = setInterval(() => {
        if (!state.timerStart) return;
        const elapsed = Math.floor((Date.now() - state.timerStart) / 1000);
        state.remainingTime = Math.max(0, totalSeconds - elapsed);
        updateTimerDisplay();
        if (state.remainingTime <= 0) {
            clearInterval(state.timerInterval);
            completeTask();
        }
    }, 1000);
}

function finishTask() {
    if (!state.activeTaskId) return;
    if (state.timerInterval) clearInterval(state.timerInterval);
    stopAudio();
    completeTask();
}

function cancelTask() {
    if (!state.activeTaskId) return;
    if (state.timerInterval) clearInterval(state.timerInterval);
    stopAudio();
    state.isPaused = false;
    
    const task = state.tasks.find(t => t.id === state.activeTaskId);
    if (task) {
        const canceledTask = { ...task, canceledAt: Date.now() };
        state.canceledTasks.unshift(canceledTask);
        if (state.canceledTasks.length > 100) state.canceledTasks.pop();
    }
    
    const currentIndex = state.tasks.findIndex(t => t.id === state.activeTaskId);
    state.tasks = state.tasks.filter(task => task.id !== state.activeTaskId);
    
    clearActiveTask();
    
    const nextTask = state.tasks[currentIndex];
    if (nextTask) {
        setActiveTask(nextTask.id);
    }
    
    saveToLocalStorage();
}

function completeTask() {
    if (!state.activeTaskId) return;
    const task = state.tasks.find(t => t.id === state.activeTaskId);
    if (!task) return;
    
    clearInterval(state.timerInterval);
    stopAudio();
    playCompletionSound();
    
    const completedTask = { ...task, completedAt: Date.now() };
    state.completedTasks.unshift(completedTask);
    if (state.completedTasks.length > 100) state.completedTasks.pop();
    
    state.stats.todayFocusTime += task.duration;
    state.stats.tasksCompleted++;
    if (task.sound !== 'none') {
        state.stats.soundUsage[task.sound] = (state.stats.soundUsage[task.sound] || 0) + 1;
    }
    
    state.tasks = state.tasks.filter(t => t.id !== state.activeTaskId);
    state.activeTaskId = null;
    state.isPaused = false;
    
    DOM.completedTaskName.textContent = task.name;
    DOM.completionModal.classList.remove('hidden');
    createConfetti();
    
    updateTaskList();
    updateStats();
    saveToLocalStorage();
    clearActiveTask();
}

function createConfetti() {
    const container = document.querySelector('.confetti-container');
    container.innerHTML = '';
    const colors = ['#4f46e5', '#60a5fa', '#34d399', '#fbbf24', '#f87171'];
    for (let i = 0; i < 100; i++) {
        const confetti = document.createElement('div');
        confetti.className = 'confetti fixed top-0 w-2 h-2 bg-yellow-400 opacity-0 animate-fall';
        confetti.style.left = Math.random() * 100 + 'vw';
        confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        confetti.style.animationDelay = Math.random() * 2 + 's';
        container.appendChild(confetti);
    }
    setTimeout(() => { container.innerHTML = ''; }, 5000);
}

function startNextTask() {
    if (state.completionSound) state.completionSound.stop();
    DOM.completionModal.classList.add('hidden');
    const nextTask = state.tasks.find(task => !task.completed && !task.canceled);
    if (nextTask) setActiveTask(nextTask.id);
}

function startBreak() {
    if (state.completionSound) state.completionSound.stop();
    DOM.completionModal.classList.add('hidden');
    clearActiveTask();
    DOM.breakModal.classList.remove('hidden');
    let breakTime = 5 * 60;
    updateBreakTimerDisplay(breakTime);
    state.breakTimerInterval = setInterval(() => {
        breakTime--;
        updateBreakTimerDisplay(breakTime);
        if (breakTime <= 0) endBreak();
    }, 1000);
}

function updateBreakTimerDisplay(seconds) {
    DOM.breakTimer.textContent = formatTime(seconds);
}

function endBreak() {
    if (state.breakTimerInterval) clearInterval(state.breakTimerInterval);
    DOM.breakModal.classList.add('hidden');
    if (state.tasks.length > 0) setActiveTask(state.tasks[0].id);
    else clearActiveTask();
}

function endSession() {
    if (state.completionSound) state.completionSound.stop();
    DOM.completionModal.classList.add('hidden');
    clearActiveTask();
    updateStats();
}

function toggleStatsModal() {
    DOM.statsModal.classList.toggle('hidden');
    if (!DOM.statsModal.classList.contains('hidden')) updateStats();
}

function updateStats() {
    DOM.statsTodayFocusTime.textContent = `${state.stats.todayFocusTime} minutes`;
    DOM.statsTasksCompleted.textContent = `${state.stats.tasksCompleted} ${state.stats.tasksCompleted === 1 ? 'task' : 'tasks'}`;
    let mostUsedSound = 'None', maxCount = 0;
    for (const [sound, count] of Object.entries(state.stats.soundUsage)) {
        if (count > maxCount) {
            maxCount = count;
            mostUsedSound = findAudioName(sound);
        }
    }
    DOM.statsMostUsedSound.textContent = mostUsedSound;
    DOM.statsRecentTasksList.innerHTML = '';
    if (state.completedTasks.length === 0) {
        DOM.statsRecentTasksList.innerHTML = '<li class="py-3 text-gray-500 italic">No completed tasks yet</li>';
        return;
    }
    state.completedTasks.slice(0, 5).forEach(task => {
        const li = document.createElement('li');
        li.className = 'py-3';
        const date = new Date(task.completedAt);
        li.innerHTML = `
            <div class="flex justify-between">
                <div><h4 class="font-medium">${task.name}</h4><span class="text-sm text-gray-500">${task.duration} minutes</span></div>
                <div class="text-right text-sm text-gray-500">${date.toLocaleDateString()}<br>${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
            </div>
        `;
        DOM.statsRecentTasksList.appendChild(li);
    });
}

function formatTime(seconds) {
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
}

function updateTimerDisplay() {
    const task = state.tasks.find(t => t.id === state.activeTaskId);
    let totalSeconds = task ? task.duration * 60 : 0;
    if (state.timerStart && !state.isPaused) {
        const elapsed = Math.floor((Date.now() - state.timerStart) / 1000);
        state.remainingTime = Math.max(0, totalSeconds - elapsed);
    }
    DOM.timerDisplay.textContent = formatTime(state.remainingTime);
    if (task) {
        DOM.timerBar.style.width = `${Math.max(0, (state.remainingTime / totalSeconds) * 100)}%`;
    }
}

function pauseAudio() {
    activeSounds.forEach(soundName => {
        if(sounds[soundName] && !sounds[soundName].paused) {
            sounds[soundName].pause();
        }
    });
}

function resumeAudio() {
    activeSounds.forEach(soundName => {
        if(sounds[soundName] && sounds[soundName].paused) {
            sounds[soundName].play().catch(e => console.error("Error resuming audio:", e));
        }
    });
}

function updateSliderValue(slider) {
    const valueDisplay = slider.parentElement.querySelector('.channel-value');
    if (valueDisplay) valueDisplay.textContent = `${slider.value}%`;
}

function adjustVolume() {
    const volume = parseInt(DOM.volumeControl.value) / 100;
    setGlobalVolume(volume);
    updateMuteButtonIcon(volume > 0);
}

function increaseVolume() {
    const currentVolume = parseInt(DOM.volumeControl.value);
    const newVolumeValue = Math.min(currentVolume + 10, 100);
    DOM.volumeControl.value = newVolumeValue;
    DOM.volumeValue.textContent = `${newVolumeValue}%`;
    setGlobalVolume(newVolumeValue / 100);
    updateMuteButtonIcon(newVolumeValue > 0);
}

function decreaseVolume() {
    const currentVolume = parseInt(DOM.volumeControl.value);
    const newVolumeValue = Math.max(currentVolume - 10, 0);
    DOM.volumeControl.value = newVolumeValue;
    DOM.volumeValue.textContent = `${newVolumeValue}%`;
    setGlobalVolume(newVolumeValue / 100);
    updateMuteButtonIcon(newVolumeValue > 0);
}

function toggleMute() {
    const currentVolume = parseInt(DOM.volumeControl.value);
    let newVolume = 0;
    if (currentVolume === 0) newVolume = state.previousVolume || 50;
    else state.previousVolume = currentVolume;
    DOM.volumeControl.value = newVolume;
    DOM.volumeValue.textContent = `${newVolume}%`;
    setGlobalVolume(newVolume / 100);
    updateMuteButtonIcon(newVolume > 0);
}

function updateMuteButtonIcon(isAudible) {
    const icon = DOM.muteButton.querySelector('i');
    icon.className = `fas ${isAudible ? 'fa-volume-up' : 'fa-volume-mute'}`;
    DOM.muteButton.title = isAudible ? "Mute" : "Unmute";
}

function saveToLocalStorage() {
    try {
        const dataToSave = {
            tasks: state.tasks,
            completedTasks: state.completedTasks,
            canceledTasks: state.canceledTasks,
            stats: state.stats
        };
        localStorage.setItem(getStorageKey(currentUserId), JSON.stringify(dataToSave));
        if (authClient && currentUserId) scheduleSyncToCloud();
    } catch (error) {
        console.warn('Could not save data to localStorage:', error);
    }
}

function loadFromLocalStorage(userId) {
    try {
        const p = readStoragePayload(userId);
        state.tasks = p.tasks;
        state.completedTasks = p.completedTasks;
        state.canceledTasks = p.canceledTasks;
        state.stats = p.stats;
    } catch (error) {
        console.warn('Could not load data from localStorage:', error);
    }
}

function deleteCompletedTask(taskId) {
    state.completedTasks = state.completedTasks.filter(task => task.id !== taskId);
    deleteTaskLocalMusic(taskId).catch(() => {});
    saveToLocalStorage();
    updateTaskList();
}

function deleteCanceledTask(taskId) {
    state.canceledTasks = state.canceledTasks.filter(task => task.id !== taskId);
    deleteTaskLocalMusic(taskId).catch(() => {});
    saveToLocalStorage();
    updateTaskList();
}

function initializeAudioContext() {
    if (!audioContext) audioContext = new (window.AudioContext || window.webkitAudioContext)();
    if (audioContext.state === 'suspended') audioContext.resume();
}

function loadCompletionSound() {
    fetch('audio/crowdcheers.mp3')
        .then(response => response.arrayBuffer())
        .then(arrayBuffer => audioContext.decodeAudioData(arrayBuffer))
        .then(audioBuffer => { completionSoundBuffer = audioBuffer; })
        .catch(error => console.error('Error loading completion sound:', error));
}

function playCompletionSound() {
    if (!completionSoundBuffer) return;
    initializeAudioContext();
    if (audioContext.state === 'suspended') {
        audioContext.resume().then(() => playCompletionSoundInternal()).catch(e=>console.error(e));
    } else {
        playCompletionSoundInternal();
    }
}

function playCompletionSoundInternal() {
    const source = audioContext.createBufferSource();
    source.buffer = completionSoundBuffer;
    const gainNode = audioContext.createGain();
    gainNode.gain.value = 0.3;
    source.connect(gainNode);
    gainNode.connect(audioContext.destination);
    state.completionSound = source;
    source.start(0);
}

function setupTabs() {
    const tabButtons = document.querySelectorAll('.tab-button');
    const tabPanes = document.querySelectorAll('.tab-pane');
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const newTabId = button.dataset.tab;
            if (state.activeTaskId && state.timerInterval && !state.isPaused) pauseTask();
            
            tabPanes.forEach(pane => pane.classList.add('hidden'));
            tabButtons.forEach(btn => {
                btn.classList.remove('active', 'bg-[rgb(2,4,3)]', 'text-white');
                btn.style.setProperty('--after-opacity', '0');
                btn.classList.add('text-gray-600', 'dark:text-gray-300');
            });

            button.classList.add('active', 'bg-[rgb(2,4,3)]', 'text-white');
            button.classList.remove('text-gray-600', 'dark:text-gray-300');
            button.style.setProperty('--after-opacity', '1');
            document.getElementById(`${newTabId}-tab`).classList.remove('hidden');
        });
    });
}

function setupYouTubePlayer() {
    const youtubeUrlInput = document.getElementById('youtube-url');
    const loadYoutubeButton = document.getElementById('load-youtube');
    const youtubePlayerContainer = document.getElementById('youtube-player');
    const youtubeIframe = document.getElementById('youtube-iframe');
    loadYoutubeButton.addEventListener('click', () => {
        const url = youtubeUrlInput.value.trim();
        if (!url) return;
        const videoId = extractYouTubeId(url);
        if (!videoId) { alert('Please enter a valid YouTube URL'); return; }
        youtubeIframe.src = `https://www.youtube.com/embed/${videoId}?enablejsapi=1`;
        youtubePlayerContainer.classList.remove('hidden');
        if (typeof YT !== 'undefined') {
            youtubePlayer = new YT.Player('youtube-iframe', {
                events: { 'onReady': onYouTubePlayerReady, 'onStateChange': onYouTubePlayerStateChange }
            });
        }
    });
}

function extractYouTubeId(url) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
}

function loadTaskYouTubeVideo(url) {
    const videoId = extractYouTubeId(url);
    if (!videoId) return;
    const youtubePlayerContainer = document.getElementById('youtube-player');
    const youtubeIframe = document.getElementById('youtube-iframe');
    const youtubeUrlInput = document.getElementById('youtube-url');
    if (!youtubePlayerContainer || !youtubeIframe) return;
    stopAudio();
    youtubeIframe.src = `https://www.youtube.com/embed/${videoId}?autoplay=1`;
    youtubePlayerContainer.classList.remove('hidden');
    if (youtubeUrlInput) youtubeUrlInput.value = url;
    document.querySelectorAll('.tab-pane').forEach(pane => pane.classList.add('hidden'));
    document.querySelectorAll('.tab-button').forEach(btn => {
        btn.classList.remove('active', 'bg-[rgb(2,4,3)]', 'text-white');
        btn.style.setProperty('--after-opacity', '0');
        btn.classList.add('text-gray-600', 'dark:text-gray-300');
    });
    const youtubeTabBtn = document.querySelector('.tab-button[data-tab="youtube"]');
    const youtubeTabPane = document.getElementById('youtube-tab');
    if (youtubeTabBtn) {
        youtubeTabBtn.classList.add('active', 'bg-[rgb(2,4,3)]', 'text-white');
        youtubeTabBtn.classList.remove('text-gray-600', 'dark:text-gray-300');
        youtubeTabBtn.style.setProperty('--after-opacity', '1');
    }
    if (youtubeTabPane) youtubeTabPane.classList.remove('hidden');
}

function onYouTubePlayerReady(event) {}
function onYouTubePlayerStateChange(event) {
    isYoutubePlaying = (event.data === YT.PlayerState.PLAYING);
}

function initializeSoundMixer() {
    const soundItems = document.querySelectorAll('.sound-item');
    const masterVolumeSlider = document.getElementById('master-volume-slider');
    const volumeValue = document.getElementById('volume-value');
    const selectedSoundName = document.getElementById('selected-sound-name');

    soundItems.forEach(item => {
        const checkbox = item.querySelector('.sound-checkbox');
        const soundName = checkbox.dataset.sound;
        soundElements[soundName] = { element: item, checkbox: checkbox, audio: null };

        item.addEventListener('click', (e) => {
            if (e.target === checkbox) return;
            if (selectedSound === soundName) {
                selectedSound = null;
                item.classList.remove('selected');
                selectedSoundName.textContent = 'Select a sound to adjust volume';
                masterVolumeSlider.value = 50;
                volumeValue.textContent = '50%';
            } else {
                if (selectedSound) soundElements[selectedSound].element.classList.remove('selected');
                selectedSound = soundName;
                item.classList.add('selected');
                selectedSoundName.textContent = soundName.charAt(0).toUpperCase() + soundName.slice(1);
                masterVolumeSlider.value = soundVolumes[soundName];
                volumeValue.textContent = `${soundVolumes[soundName]}%`;
            }
        });
        
        // ***FIXED***: The faulty event listener that was here has been removed.
        // The correct listener is now the only one, defined in the DOMContentLoaded event.
    });

    masterVolumeSlider.addEventListener('input', () => {
        const volume = parseInt(masterVolumeSlider.value);
        volumeValue.textContent = `${volume}%`;
        if (selectedSound) {
            soundVolumes[selectedSound] = volume;
            if (soundElements[selectedSound].audio) {
                soundElements[selectedSound].audio.volume = volume / 100;
            }
        }
    });
}

function continueTaskWithExtraTime(minutes) {
    const lastCompleted = state.completedTasks[0];
    if (!lastCompleted) return;
    state.completedTasks.shift();
    const newTask = { ...lastCompleted };
    delete newTask.completedAt;
    newTask.duration = minutes;
    state.tasks.unshift(newTask);
    state.activeTaskId = newTask.id;
    state.isPaused = false;
    state.remainingTime = minutes * 60;
    state.timerStart = Date.now();
    state.timerPausedAt = null;
    DOM.completionModal.classList.add('hidden');
    setActiveTask(newTask.id);
    startTask();
    updateTaskList();
    saveToLocalStorage();
}

let editTaskId = null;

function openEditTaskModal(taskId) {
    const task = state.tasks.find(t => t.id === taskId);
    if (!task) return;
    editTaskId = taskId;
    DOM.taskForm.reset();
    DOM.createTaskFormContainer.classList.remove('hidden');
    DOM.taskNameInput.value = task.name;
    DOM.taskTimeInput.value = task.duration;
    DOM.taskSoundInput.value = task.sound;
    if (DOM.taskYoutubeUrlInput) DOM.taskYoutubeUrlInput.value = task.youtubeUrl || '';
    toggleTaskLocalMusicSection();
    if (DOM.taskLocalMusicLabel) DOM.taskLocalMusicLabel.textContent = task.sound === 'local_music' ? 'Files saved (select new to replace)' : 'Select music files';
    DOM.createTaskFormContainer.querySelector('h2').textContent = 'Edit Task';
    DOM.taskForm.querySelector('button[type="submit"]').textContent = 'Save Changes';
    DOM.taskNameInput.focus();
}
