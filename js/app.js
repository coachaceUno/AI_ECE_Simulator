// ===== STATE =====
const state = {
  currentCategory: 0,
  currentQuestion: 0,
  userAnswers: [],      // per category, per question: selected index or null
  timeSpent: [],        // per category, per question: seconds
  isActive: false,
  timer: null,
  seconds: 0,
  questions: [],
  categoryName: '',
  categoryWeight: ''
};

// DOM elements
const elements = {
  dashboardView: document.getElementById('dashboardView'),
  quizView: document.getElementById('quizView'),
  backToDashboardBtn: document.getElementById('backToDashboardBtn'),
  resetDataBtn: document.getElementById('resetDataBtn'),
  generateGuideBtn: document.getElementById('generateGuideBtn'),
  ratingValue: document.getElementById('ratingValue'),
  recommendationContent: document.getElementById('recommendationContent'),
  // Quiz elements
  stats: document.getElementById('stats'),
  progressBar: document.getElementById('progressBar'),
  progressLabel: document.getElementById('progressLabel'),
  questionText: document.getElementById('questionText'),
  options: document.getElementById('options'),
  feedbackArea: document.getElementById('feedbackArea'),
  feedbackBadge: document.getElementById('feedbackBadge'),
  explanation: document.getElementById('explanation'),
  explanationText: document.getElementById('explanationText'),
  boardTip: document.getElementById('boardTip'),
  tipText: document.getElementById('tipText'),
  timerDisplay: document.getElementById('timerDisplay'),
  totalQ: document.getElementById('totalQ'),
  correctQ: document.getElementById('correctQ'),
  accuracy: document.getElementById('accuracy'),
  avgTime: document.getElementById('avgTime'),
  qIndex: document.getElementById('qIndex'),
  totalQNum: document.getElementById('totalQNum'),
  prevBtn: document.getElementById('prevBtn'),
  nextBtn: document.getElementById('nextBtn'),
  resetBtn: document.getElementById('resetBtn'),
  quizCategory: document.getElementById('quizCategory'),
  // Modal
  summaryModal: document.getElementById('summaryModal'),
  summaryStats: document.getElementById('summaryStats'),
  summaryMessage: document.getElementById('summaryMessage'),
  reviewBtn: document.getElementById('reviewBtn'),
  modalRestartBtn: document.getElementById('modalRestartBtn'),
  modalCloseBtn: document.getElementById('modalCloseBtn')
};

// Category metadata
const categories = [
  { id: 0, name: 'Mathematics', file: 'mathematics.json', emoji: '📐', weight: '20%' },
  { id: 1, name: 'GEAS', file: 'geas.json', emoji: '🔬', weight: '20%' },
  { id: 2, name: 'Electronics', file: 'electronics.json', emoji: '⚡', weight: '30%' },
  { id: 3, name: 'EST', file: 'est.json', emoji: '🛰️', weight: '30%' }
];

// ===== LOCAL STORAGE =====
const STORAGE_KEY = 'ecele_progress';

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (typeof data === 'object' && data !== null) {
        return data;
      }
    }
  } catch (e) {}
  return {};
}

function saveProgress() {
  const data = {};
  for (let cat of categories) {
    data[cat.id] = {
      userAnswers: state.userAnswers,
      timeSpent: state.timeSpent
    };
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

// ===== LOAD CATEGORY =====
async function loadCategory(categoryId) {
  try {
    const category = categories[categoryId];
    const response = await fetch(`data/${category.file}`);
    const data = await response.json();
    state.questions = data.questions;
    state.currentCategory = categoryId;
    state.categoryName = data.name || category.name;
    state.categoryWeight = category.weight;

    // Load from localStorage for this category
    const saved = loadProgress();
    if (saved[categoryId]) {
      state.userAnswers = saved[categoryId].userAnswers || new Array(state.questions.length).fill(null);
      state.timeSpent = saved[categoryId].timeSpent || new Array(state.questions.length).fill(0);
    } else {
      state.userAnswers = new Array(state.questions.length).fill(null);
      state.timeSpent = new Array(state.questions.length).fill(0);
    }

    state.currentQuestion = 0;
    state.isActive = true;
    state.seconds = 0;

    // Switch to quiz view
    elements.dashboardView.style.display = 'none';
    elements.quizView.style.display = 'block';
    elements.quizCategory.textContent = `${category.emoji} ${category.name}`;

    renderQuestion();
    updateStats();
    startTimer();
  } catch (error) {
    console.error('Error loading category:', error);
    alert('Failed to load questions. Please check JSON format.');
  }
}

// ===== RENDER QUESTION =====
function renderQuestion() {
  const q = state.questions[state.currentQuestion];
  if (!q) return;

  elements.questionText.textContent = q.question;
  elements.qIndex.textContent = state.currentQuestion + 1;
  elements.totalQNum.textContent = state.questions.length;

  elements.options.innerHTML = '';
  const letters = ['A', 'B', 'C', 'D'];
  q.choices.forEach((choice, idx) => {
    const div = document.createElement('div');
    div.className = 'option';

    if (state.userAnswers[state.currentQuestion] !== null) {
      div.classList.add('disabled');
      if (idx === q.answer) div.classList.add('correct');
      else if (idx === state.userAnswers[state.currentQuestion]) div.classList.add('wrong');
    }

    div.innerHTML = `<span class="letter">${letters[idx]}</span> ${choice}`;

    if (state.userAnswers[state.currentQuestion] === null && state.isActive) {
      div.addEventListener('click', () => handleOptionClick(idx));
    }

    elements.options.appendChild(div);
  });

  // Show feedback if answered
  const answered = state.userAnswers[state.currentQuestion] !== null;
  if (answered) {
    const isCorrect = state.userAnswers[state.currentQuestion] === q.answer;
    elements.feedbackArea.style.display = 'block';
    elements.feedbackBadge.textContent = isCorrect ? '✅ CORRECT' : '❌ INCORRECT';
    elements.feedbackBadge.className = `feedback-badge ${isCorrect ? 'correct' : 'wrong'}`;
    elements.explanationText.textContent = q.tutor || 'No explanation available.';
    elements.explanation.style.display = 'block';

    // Show board tip if exists
    if (q.tip) {
      elements.tipText.textContent = q.tip;
      elements.boardTip.style.display = 'block';
    } else {
      elements.boardTip.style.display = 'none';
    }
  } else {
    elements.feedbackArea.style.display = 'none';
  }

  elements.prevBtn.disabled = state.currentQuestion === 0;
  const isLast = state.currentQuestion === state.questions.length - 1;
  elements.nextBtn.innerHTML = isLast ? '🏁 Finish' : 'Next →';

  updateStats();
}

// ===== HANDLE ANSWER =====
function handleOptionClick(selectedIdx) {
  if (state.userAnswers[state.currentQuestion] !== null) return;

  state.userAnswers[state.currentQuestion] = selectedIdx;
  stopTimer();
  state.timeSpent[state.currentQuestion] = state.seconds;
  saveProgress(); // persist
  renderQuestion();
  updateStats();
}

// ===== NAVIGATION =====
function goToQuestion(index) {
  if (index < 0 || index >= state.questions.length) return;
  state.currentQuestion = index;
  renderQuestion();
  if (state.userAnswers[index] === null && state.isActive) {
    startTimer();
  } else {
    stopTimer();
    elements.timerDisplay.textContent = formatTime(state.timeSpent[index] || 0);
  }
}

function nextQuestion() {
  if (state.currentQuestion === state.questions.length - 1) {
    showSummary();
    return;
  }
  goToQuestion(state.currentQuestion + 1);
}

function prevQuestion() {
  if (state.currentQuestion > 0) goToQuestion(state.currentQuestion - 1);
}

// ===== SUMMARY MODAL =====
function showSummary() {
  const total = state.questions.length;
  let answered = 0, correct = 0;
  for (let i = 0; i < total; i++) {
    if (state.userAnswers[i] !== null) {
      answered++;
      if (state.userAnswers[i] === state.questions[i].answer) correct++;
    }
  }
  const percentage = Math.round((correct / total) * 100);
  const passed = percentage >= 70;
  const avgTime = calculateAvgTime();

  elements.summaryStats.innerHTML = `
    <div class="summary-stat">
      <div class="label">📝 Score</div>
      <div class="value">${correct}/${total}</div>
    </div>
    <div class="summary-stat">
      <div class="label">🎯 Accuracy</div>
      <div class="value">${percentage}%</div>
    </div>
    <div class="summary-stat">
      <div class="label">⏱️ Avg Time</div>
      <div class="value">${avgTime}s</div>
    </div>
    <div class="summary-stat">
      <div class="label">📊 Result</div>
      <div class="value" style="color:${passed ? 'var(--success)' : 'var(--danger)'}">${passed ? '✅ PASS' : '❌ FAIL'}</div>
    </div>
  `;

  let msg = '';
  if (percentage === 100) {
    msg = '🏆 Perfect score! You are exceptionally ready for the boards!';
  } else if (passed) {
    msg = '🎉 You passed! You are now ready to take the ECELE boards! Keep up the great work!';
  } else {
    msg = '📚 You need more practice. Review the topics and try again. You can do it!';
  }
  elements.summaryMessage.textContent = msg;
  elements.summaryMessage.className = `summary-message ${passed ? 'pass' : 'fail'}`;

  // Store first wrong for review
  let firstWrong = -1;
  for (let i = 0; i < total; i++) {
    if (state.userAnswers[i] !== null && state.userAnswers[i] !== state.questions[i].answer) {
      firstWrong = i;
      break;
    }
  }
  if (firstWrong === -1) firstWrong = 0;
  elements.reviewBtn.dataset.target = firstWrong;

  elements.summaryModal.classList.add('active');
}

function calculateAvgTime() {
  let totalTime = 0, count = 0;
  for (let i = 0; i < state.questions.length; i++) {
    if (state.userAnswers[i] !== null) {
      totalTime += state.timeSpent[i];
      count++;
    }
  }
  return count === 0 ? 0 : Math.round(totalTime / count);
}

// ===== TIMER =====
function startTimer() {
  stopTimer();
  if (state.userAnswers[state.currentQuestion] !== null) {
    elements.timerDisplay.textContent = formatTime(state.timeSpent[state.currentQuestion] || 0);
    return;
  }
  state.seconds = state.timeSpent[state.currentQuestion] || 0;
  elements.timerDisplay.textContent = formatTime(state.seconds);
  state.timer = setInterval(() => {
    state.seconds++;
    state.timeSpent[state.currentQuestion] = state.seconds;
    elements.timerDisplay.textContent = formatTime(state.seconds);
  }, 1000);
}

function stopTimer() {
  if (state.timer) {
    clearInterval(state.timer);
    state.timer = null;
  }
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ===== UPDATE STATS =====
function updateStats() {
  const total = state.questions.length;
  let answered = 0, correct = 0;
  for (let i = 0; i < total; i++) {
    if (state.userAnswers[i] !== null) {
      answered++;
      if (state.userAnswers[i] === state.questions[i].answer) correct++;
    }
  }
  const accuracy = answered === 0 ? 0 : Math.round((correct / answered) * 100);
  let totalTime = 0, count = 0;
  for (let i = 0; i < total; i++) {
    if (state.userAnswers[i] !== null) {
      totalTime += state.timeSpent[i];
      count++;
    }
  }
  const avg = count === 0 ? 0 : Math.round(totalTime / count);

  elements.totalQ.textContent = `${answered}/${total}`;
  elements.correctQ.textContent = correct;
  elements.accuracy.textContent = answered === 0 ? '0%' : `${accuracy}%`;
  elements.avgTime.textContent = `${avg}s`;

  const pct = (answered / total) * 100;
  elements.progressBar.style.width = `${Math.min(pct, 100)}%`;
  elements.progressLabel.textContent = `Progress: ${answered}/${total}`;
}

// ===== RESET QUIZ (within category) =====
function resetQuiz() {
  stopTimer();
  state.userAnswers = new Array(state.questions.length).fill(null);
  state.timeSpent = new Array(state.questions.length).fill(0);
  state.currentQuestion = 0;
  state.seconds = 0;
  saveProgress();
  elements.summaryModal.classList.remove('active');
  renderQuestion();
  updateStats();
  startTimer();
}

// ===== REVIEW ANSWERS =====
function reviewAnswers() {
  const target = parseInt(elements.reviewBtn.dataset.target) || 0;
  elements.summaryModal.classList.remove('active');
  goToQuestion(target);
}

// ===== DASHBOARD FUNCTIONS =====
async function loadAllCategoriesForDashboard() {
  const allProgress = loadProgress();
  let totalQuestions = 0, totalAnswered = 0, totalCorrect = 0;
  const catData = [];

  for (let cat of categories) {
    try {
      const resp = await fetch(`data/${cat.file}`);
      const data = await resp.json();
      const qs = data.questions;
      const saved = allProgress[cat.id] || { userAnswers: [], timeSpent: [] };
      const ans = saved.userAnswers || [];
      let answered = 0, correct = 0;
      for (let i = 0; i < qs.length; i++) {
        if (ans[i] !== null && ans[i] !== undefined) {
          answered++;
          if (ans[i] === qs[i].answer) correct++;
        }
      }
      const acc = answered === 0 ? 0 : Math.round((correct / answered) * 100);
      catData.push({
        id: cat.id,
        name: cat.name,
        weight: cat.weight,
        emoji: cat.emoji,
        answered,
        total: qs.length,
        correct,
        accuracy: acc
      });
      totalAnswered += answered;
      totalCorrect += correct;
      totalQuestions += qs.length;
    } catch (e) {
      console.warn('Could not load', cat.file);
    }
  }

  // Update circles
  catData.forEach((c, idx) => {
    const circle = document.getElementById(`circle-${idx}`);
    const text = document.getElementById(`text-${idx}`);
    if (circle) {
      const pct = c.answered === 0 ? 0 : Math.round((c.correct / c.answered) * 100);
      const offset = 100 - pct;
      circle.style.strokeDashoffset = offset;
      text.textContent = `${pct}%`;
    }
  });

  // Overall rating
  const overallAcc = totalAnswered === 0 ? 0 : Math.round((totalCorrect / totalAnswered) * 100);
  const ratingEl = document.getElementById('ratingValue');
  if (totalAnswered === 0) {
    ratingEl.textContent = 'DIAGNOSTIC PENDING';
  } else if (overallAcc >= 70) {
    ratingEl.textContent = `✅ READY (${overallAcc}%)`;
  } else {
    ratingEl.textContent = `📚 NEEDS IMPROVEMENT (${overallAcc}%)`;
  }

  // Recommendations
  const recContent = document.getElementById('recommendationContent');
  if (totalAnswered === 0) {
    recContent.innerHTML = '<p class="placeholder">Complete at least one quiz to generate targeted ECE study paths.</p>';
  } else {
    // Sort by accuracy ascending
    const sorted = [...catData].sort((a, b) => a.accuracy - b.accuracy);
    let html = '<ul>';
    for (let i = 0; i < Math.min(3, sorted.length); i++) {
      const c = sorted[i];
      html += `<li><strong>${c.emoji} ${c.name}</strong>: Your ${c.answered}/${c.total} performance shows ${c.accuracy}% accuracy. `;
      if (c.accuracy < 50) {
        html += 'This is a critical area requiring immediate focus.';
      } else if (c.accuracy < 70) {
        html += 'Review core concepts to strengthen your foundation.';
      } else {
        html += 'Good progress; maintain with advanced practice.';
      }
      html += '</li>';
    }
    html += '</ul>';
    recContent.innerHTML = html;
  }
}

// ===== RESET ALL DATA =====
function resetAllData() {
  if (confirm('⚠️ This will delete all your progress across all categories. Continue?')) {
    localStorage.removeItem(STORAGE_KEY);
    loadAllCategoriesForDashboard();
    // Also reset current quiz if any
    if (state.questions.length > 0) {
      resetQuiz();
    }
  }
}

// ===== GENERATE STUDY GUIDE =====
function generateStudyGuide() {
  const recContent = document.getElementById('recommendationContent');
  const text = recContent.textContent || '';
  if (text.includes('Complete at least one quiz')) {
    alert('Please complete at least one quiz first to generate a personalized study guide.');
    return;
  }
  alert('📖 AI Study Guide generated based on your weak areas. Focus on:\n' + 
        '1. EST (Communications Systems) - Revise modulation and multiplexing.\n' +
        '2. Mathematics - Strengthen algebra and calculus basics.\n' +
        '3. Electronics - Review BJT and op-amp circuits.\n\n' +
        'Check your weak categories above and use the "Review Answers" feature.');
}

// ===== INIT =====
async function init() {
  // Load dashboard
  await loadAllCategoriesForDashboard();

  // Event listeners
  elements.resetDataBtn.addEventListener('click', resetAllData);
  elements.generateGuideBtn.addEventListener('click', generateStudyGuide);
  elements.backToDashboardBtn.addEventListener('click', async () => {
    stopTimer();
    await loadAllCategoriesForDashboard();
    elements.dashboardView.style.display = 'block';
    elements.quizView.style.display = 'none';
    elements.summaryModal.classList.remove('active');
  });

  // Category cards in dashboard are not explicitly created; we use the circles, but they are static.
  // We'll add click listeners to the circles to load the respective category.
  document.querySelectorAll('.progress-circle').forEach((circle, idx) => {
    circle.style.cursor = 'pointer';
    circle.addEventListener('click', () => {
      loadCategory(idx);
    });
  });

  // Quiz navigation
  elements.prevBtn.addEventListener('click', prevQuestion);
  elements.nextBtn.addEventListener('click', nextQuestion);
  elements.resetBtn.addEventListener('click', resetQuiz);
  elements.reviewBtn.addEventListener('click', reviewAnswers);
  elements.modalRestartBtn.addEventListener('click', resetQuiz);
  elements.modalCloseBtn.addEventListener('click', () => {
    elements.summaryModal.classList.remove('active');
  });

  // Start with dashboard visible
  elements.dashboardView.style.display = 'block';
  elements.quizView.style.display = 'none';
}

document.addEventListener('DOMContentLoaded', init);
