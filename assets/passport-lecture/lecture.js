(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const chapterNodes = [...get('guide-content').querySelectorAll('section[data-title]')];
  const chapters = chapterNodes.map(section => [...section.querySelectorAll('article')].map(article => ({
    title: article.querySelector('h4').textContent,
    junior: article.querySelector('.junior').textContent.slice(3),
    senior: article.querySelector('.senior').textContent.slice(3)
  })));
  const quiz = JSON.parse(get('quiz-data').textContent);
  const [, examples] = window.passportExamples;
  const labels = chapterNodes.map((node, i) => `第${i + 1}講｜${node.dataset.title}`);
  labels.push('最終講｜理解度テスト');
  let chapter = 0, scene = 0, senior = false, auto = false, timer;
  let question = 0, correct = new Set(), order = [], finishDate = '';

  function stop() {
    clearTimeout(timer);
    auto = false;
    get('auto').setAttribute('aria-pressed', 'false');
    get('auto').textContent = '自動送り';
  }
  function schedule() {
    clearTimeout(timer);
    if (auto) timer = setTimeout(() => step(1, false), Math.max(3600, get('line').textContent.length * 95));
  }
  function shuffle(items) {
    const copy = [...items];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function go(index, focus = true) {
    stop();
    chapter = index;
    scene = 0;
    senior = false;
    render();
    if (focus) get('chapter-title').focus();
  }
  function step(direction, focus = true) {
    if (focus) stop();
    if (direction > 0) {
      if (!senior) senior = true;
      else if (scene + 1 < chapters[chapter].length) { scene++; senior = false; }
      else if (chapter + 1 < chapters.length) { chapter++; scene = 0; senior = false; }
      else { go(chapters.length, focus); return; }
    } else if (senior) senior = false;
    else if (scene > 0) { scene--; senior = true; }
    else if (chapter > 0) { chapter--; scene = chapters[chapter].length - 1; senior = true; }
    render();
    if (focus) get('dialogue').focus({ preventScroll: true });
  }
  function example() {
    let content = examples.card;
    if (chapter === 1 || chapter === 2) {
      content = examples.rewards;
      if (chapter === 2 && scene === 3) content += '<p class="price"><del>1,500円</del> → <b>1,000円</b><br><small>最初の30分／税込・飲み放題<br>2027年2月1日以降・前月15pt達成時</small></p>';
    } else if (chapter === 3) {
      content = examples.outfit;
      if (scene === 1) content += '<div class="items"><span>ベスト</span><span>丸眼鏡</span><span>リボン</span></div><p class="example-label">特典アイテムを選ぶ</p>';
      if (scene === 2) content += '<p class="example-label">試着中 · このアイテムを受け取る</p>';
      if (scene === 3) content += '<p class="example-label">✦ アイテム GET！ · 着用して保存</p>';
    } else if (chapter === 4) {
      content = scene < 3 ? examples.cheki : '<strong>デジタルチェキ券</strong><p>利用できる券 <b>1枚</b></p><p class="example-label">有効期限：2027/02/02（例）</p>';
    } else if (chapter === 5) {
      content = scene < 3 ? examples.lottery : scene === 3 ? examples.goods : examples.card;
      if (scene === 2) content += '<p>結果：ご案内順 3番（例）</p>';
    }
    get('visual').innerHTML = '<p class="mock-tag">教材用イメージ</p>' + content;
    const stamps = get('visual').querySelector('.stamps');
    if (stamps) {
      const filled = chapter === 1 ? [1, 1, 1, 4][scene] : [4, 5, 10, 15, 0][scene];
      for (let i = 1; i <= 15; i++) {
        const stamp = document.createElement('span');
        stamp.textContent = i;
        if (i <= filled) stamp.classList.add('earned');
        if (i % 5 === 0) stamp.classList.add('milestone');
        stamps.append(stamp);
      }
    }
  }
  function render() {
    const testing = chapter === chapters.length;
    get('chapter-number').textContent = testing ? 'FINAL EXAM' : `LESSON ${String(chapter + 1).padStart(2, '0')}`;
    get('chapter-title').textContent = testing ? '理解度テスト' : chapterNodes[chapter].dataset.title;
    [...get('chapters').children].forEach((button, i) => button.setAttribute('aria-pressed', String(i === chapter)));
    get('story').hidden = testing;
    get('jump-label').hidden = testing;
    get('progress').parentElement.hidden = testing;
    get('test').hidden = !testing || Boolean(finishDate);
    get('completion').hidden = !testing || !finishDate;
    if (testing) { if (!finishDate) renderQuestion(); return; }
    const record = chapters[chapter][scene];
    const number = chapters.slice(0, chapter).reduce((sum, list) => sum + list.length, 0) + scene + 1;
    get('progress').value = number;
    get('count').textContent = `${number} / 28`;
    get('speaker').textContent = senior ? '先輩メイド' : '後輩メイド';
    get('portraits').dataset.speaker = senior ? 'senior' : 'junior';
    get('scene-title').textContent = record.title;
    get('line').textContent = senior ? record.senior : record.junior;
    get('jump').replaceChildren(...chapters[chapter].map((item, i) => new Option(item.title, i)));
    get('jump').value = scene;
    get('prev').disabled = chapter === 0 && scene === 0 && !senior;
    get('next').textContent = number === 28 && senior ? '理解度テストへ' : '次へ';
    example();
    schedule();
  }
  function renderQuestion() {
    const item = quiz[question];
    if (!order.length) order = shuffle(item.choices);
    get('question').textContent = `第${question + 1}問 / 10　${item.question}`;
    get('advance-test').hidden = !correct.has(item.answer);
    get('advance-test').textContent = question === quiz.length - 1 ? '修了証を見る' : '次の問題へ';
    get('feedback').textContent = correct.has(item.answer) ? `正解！ ${item.explanation}` : '';
    get('choices').replaceChildren(...order.map(choice => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = choice.text;
      button.disabled = correct.has(item.answer);
      if (button.disabled && choice.id === item.answer) button.classList.add('correct');
      button.addEventListener('click', () => {
        if (choice.id !== item.answer) {
          get('feedback').textContent = `もう一度考えてみましょう。 ${item.explanation}`;
          return;
        }
        correct.add(choice.id);
        renderQuestion();
        get('advance-test').focus();
      });
      return button;
    }));
  }
  get('advance-test').addEventListener('click', () => {
    if (!correct.has(quiz[question].answer)) return;
    if (question < quiz.length - 1) {
      question++; order = []; renderQuestion(); get('question').focus();
    } else if (quiz.every(item => correct.has(item.answer))) {
      finishDate = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', dateStyle: 'long' }).format(new Date());
      get('completed-date').textContent = finishDate;
      render(); get('certificate-title').focus();
    }
  });
  get('save').addEventListener('click', () => {
    if (!finishDate || !quiz.every(item => correct.has(item.answer))) return;
    const canvas = document.createElement('canvas');
    canvas.width = 1200; canvas.height = 900;
    const ctx = canvas.getContext('2d');
    if (!ctx) { get('save-status').textContent = 'このブラウザではPNGを生成できません。'; return; }
    ctx.fillStyle = '#fffbef'; ctx.fillRect(0, 0, 1200, 900);
    ctx.strokeStyle = '#9a6c32';
    for (const [inset, width] of [[26, 5], [39, 2], [51, 1]]) {
      ctx.lineWidth = width; ctx.strokeRect(inset, inset, 1200 - inset * 2, 900 - inset * 2);
    }
    ctx.textAlign = 'center';
    const line = (value, size, y, color = '#4b302d') => {
      ctx.fillStyle = color; ctx.font = `${size}px "Yu Mincho", "Hiragino Mincho ProN", serif`; ctx.fillText(value, 600, y, 1010);
    };
    line('PO.TORO', 43, 120); line('♛', 60, 192, '#9a6c32');
    line('ポトロパスポート', 53, 263); line('講義修了証', 62, 342);
    line('Certificate of Completion', 31, 401, '#805626');
    line('あなたはポトロパスポート講義を修了し、', 32, 483);
    line('理解度テストの全10問に正解されました。', 32, 530);
    line('10 / 10', 65, 623, '#893f55');
    line('これからもポトロパスポートとともに、', 30, 690);
    line('素敵なお屋敷でのひとときをお楽しみください。', 30, 732);
    line('修了日：' + finishDate, 26, 795); line('PO.TORO', 27, 841);
    canvas.toBlob(blob => {
      if (!blob) { get('save-status').textContent = 'PNGの生成に失敗しました。'; return; }
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: url, download: 'PO.TORO-passport-certificate.png' });
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      get('save-status').textContent = 'PNGを生成しました。';
    }, 'image/png');
  });
  labels.forEach((label, i) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: label });
    button.addEventListener('click', () => go(i));
    get('chapters').append(button);
  });
  get('prev').addEventListener('click', () => step(-1));
  get('next').addEventListener('click', () => step(1));
  get('auto').addEventListener('click', () => {
    if (auto) { stop(); return; }
    auto = true; get('auto').setAttribute('aria-pressed', 'true');
    get('auto').textContent = '一時停止'; schedule();
  });
  get('jump').addEventListener('change', event => { stop(); scene = Number(event.target.value); senior = false; render(); });
  get('restart').addEventListener('click', () => {
    question = 0; correct = new Set(); order = []; finishDate = ''; get('save-status').textContent = ''; go(0);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  get('passportGuide').addEventListener('toggle', () => { if (get('passportGuide').open) stop(); });
  function openLinkedGuide() {
    if (!location.hash) return;
    const target = get(location.hash.slice(1));
    if (target && get('passportGuide').contains(target)) {
      get('passportGuide').open = true;
      if (target !== get('passportGuide')) requestAnimationFrame(() => target.scrollIntoView());
    }
  }
  get('passportGuide').open = false;
  window.addEventListener('hashchange', openLinkedGuide);
  openLinkedGuide();
  document.querySelector('a[href="#passportGuide"]').addEventListener('click', () => { get('passportGuide').open = true; });
  get('btnMenu').addEventListener('click', stop);
  render();
  get('lesson').hidden = false;
})();
