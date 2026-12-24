/* 초대 링크로 온 사람을 앱으로 보낸다. 앱이 있으면 그 파티로 열리고, 없으면 홈페이지의 앱 받는 자리로 간다.
   주소에서 읽는 것은 초대 코드 하나이고, 코드의 모양이 아니면 없는 것으로 친다. */
(() => {
  const say = (slot, words) => { document.querySelector(`[data-say="${slot}"]`).textContent = words; };
  const code = /^[A-Za-z0-9_-]{1,32}$/.exec(new URLSearchParams(location.search).get('party') ?? '')?.[0];
  const android = /Android/i.test(navigator.userAgent);
  if (code) {
    say('title', '친구가 부릅니다');
    say('text', '모닥불 곁에서 파티가 기다립니다.');
  }
  if (!android) {
    say('hint', '아이폰과 컴퓨터에서는 할 수 없습니다. 이 링크를 안드로이드 휴대폰에서 열어 주세요.');
    return;
  }
  const { host, pathname } = location;
  const home = new URL('../#download', location.href).href;
  const open = document.querySelector('[data-open]');
  open.href = `intent://${host}${pathname}${code ? `?party=${code}` : ''}#Intent;scheme=https;package=${document.body.dataset.app};S.browser_fallback_url=${encodeURIComponent(home)};end`;
  open.hidden = false;
  if (code) say('hint', '앱이 없으면 먼저 받으세요. 설치한 뒤 이 링크를 다시 누르면 친구의 파티로 들어갑니다.');
})();
