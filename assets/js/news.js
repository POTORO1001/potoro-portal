// /assets/js/news.js
(function(){
  const { tryLoadCSV, csvToNewsObjects, escapeHtml } = window.PortalCore;

  function actionLinks(links){
    return `<div class="fallback-actions">${links.map(link =>
      `<a href="${escapeHtml(link.href)}"${link.external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(link.label)}</a>`
    ).join('')}</div>`;
  }

  function newsFallback(title, text, links){
    return `
      <li class="data-fallback">
        <div class="data-fallback-title">${escapeHtml(title)}</div>
        <p class="data-fallback-text">${escapeHtml(text)}</p>
        ${actionLinks(links)}
      </li>
    `;
  }

  function parseDateSortable(value){
    const text = String(value || '').trim().replace(/-/g,'/');
    const match = text.match(/(\d{4})[\/\.](\d{1,2})[\/\.](\d{1,2})/);
    if(match){
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      return new Date(year, month - 1, day).getTime();
    }
    return 0;
  }

  async function loadNews(){
    const cfg = window.PORTAL_CONFIG || {};
    try{
      const csv = await tryLoadCSV(cfg.newsCsvUrl, cfg.newsCsvUrlAlt);
      if(!csv){
        console.error('news CSV could not be loaded', {
          newsCsvUrl: cfg.newsCsvUrl,
          newsCsvUrlAlt: cfg.newsCsvUrlAlt
        });
        return null;
      }
      const items = csvToNewsObjects(csv) || [];
      items.sort((a,b)=> parseDateSortable(b.date) - parseDateSortable(a.date));
      return items;
    }catch(err){
      console.error('loadNews failed:', err);
      return null;
    }
  }

  // Optional notice_id/title/summary/image columns support reusable featured announcements.
  // A plain date/label/text row still uses the original compact renderer.
  function richNotice(news){
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(news.noticeId || '') && !!news.title;
  }

  function safeNoticeImage(path){
    return /^img\/[a-zA-Z0-9][a-zA-Z0-9._-]*\.(?:webp|png|jpe?g)$/i.test(path || '') ? path : '';
  }

  function noticeBody(text){
    return String(text || '').split(/\r?\n\s*\r?\n/).filter(Boolean).map(block=>{
      const [first, ...rest] = block.split(/\r?\n/);
      if(first.startsWith('■ ')){
        return `<section class="rich-news-section"><h4>${escapeHtml(first.slice(2))}</h4>${rest.length ? `<p>${escapeHtml(rest.join('\n'))}</p>` : ''}</section>`;
      }
      return `<p>${escapeHtml(block)}</p>`;
    }).join('');
  }

  function renderRichNotice(news, compact){
    const date = escapeHtml(news.date || '-');
    const label = news.label ? `<span class="rich-news-label">${escapeHtml(news.label)}</span>` : '';
    const id = 'notice-' + escapeHtml(news.noticeId);
    const title = escapeHtml(news.title);
    const summary = news.summary ? `<p class="rich-news-summary">${escapeHtml(news.summary)}</p>` : '';
    const meta = `<div class="rich-news-meta"><span class="rich-news-date">${date}</span>${label}</div>`;
    if(compact){
      return `<li class="rich-news rich-news--summary">${meta}<div class="rich-news-content"><h4 class="rich-news-title">${title}</h4>${summary}<a class="rich-news-link" href="news.html#${id}">詳しく見る <span aria-hidden="true">→</span></a></div></li>`;
    }
    const image = safeNoticeImage(news.image);
    const picture = image ? `<figure class="rich-news-figure"><a href="${escapeHtml(image)}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(image)}" alt="${title}のご案内イラスト" loading="lazy" decoding="async" /></a><figcaption>イラストをタップして拡大できます</figcaption></figure>` : '';
    return `<li class="rich-news rich-news--detail" id="${id}">${meta}<article class="rich-news-article" aria-labelledby="${id}-title"><h3 class="rich-news-title" id="${id}-title">${title}</h3>${summary}<div class="rich-news-layout${image ? ' rich-news-layout--image' : ''}">${picture}<div class="rich-news-body">${noticeBody(news.text)}</div></div></article></li>`;
  }

  function renderNewsList(ulId, items, limit){
    const ul = document.getElementById(ulId);
    if(!ul) return;

    if(items === null){
      ul.innerHTML = newsFallback(
        'お知らせを取得できませんでした',
        '最新情報はXでも案内しています。時間をおいて再読み込みするか、下のリンクから確認してください。',
        [
          { href: 'https://x.com/po_toro', label: 'Xで最新情報を見る', external: true },
          { href: 'schedule.html', label: '週間お給仕表を見る' },
          { href: 'events.html', label: 'イベントを見る' }
        ]
      );
      return;
    }

    const safeItems = Array.isArray(items) ? items : [];
    const list = Number.isFinite(limit) ? safeItems.slice(0, limit) : safeItems;

    if(!list.length){
      ul.innerHTML = newsFallback(
        '現在表示できるお知らせはありません',
        '営業日やイベント情報は、ほかのページから確認できます。',
        [
          { href: 'schedule.html', label: '週間お給仕表を見る' },
          { href: 'events.html', label: 'イベントを見る' },
          { href: 'price.html', label: '料金詳細を見る' }
        ]
      );
      return;
    }

    const compact = Number.isFinite(limit);
    ul.innerHTML = list.map(news=>{
      if(richNotice(news)) return renderRichNotice(news, compact);
      const date = escapeHtml(news.date || '-');
      const label = news.label ? `<span class="label">${escapeHtml(news.label)}</span>` : '';
      const text = escapeHtml(news.text || '');
      return `<li><span class="tag news-date">${date}</span>${label}<span class="news-text">${text}</span></li>`;
    }).join('');
    // Hash targets are created after CSV loading, so restore deep-link navigation.
    if(!compact && /^#notice-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(window.location.hash)){
      const target = document.getElementById(window.location.hash.slice(1));
      if(target) requestAnimationFrame(()=>target.scrollIntoView({block:'start',behavior:'instant'}));
    }
  }

  window.PortalNews = { loadNews, renderNewsList };
})();
