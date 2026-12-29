/**
 * Remembers how this visit started (campaign tags or the referring site) so an enquiry can be credited to it. Kept in
 * sessionStorage: first-party, gone when the tab closes, sent only with a form the visitor submits.
 *
 * Inline and before hydration on purpose: people on slow phones often move on before React is ready, and their first page
 * is the only one that carries the tags. The first page view that tells us something wins. Read by lib/attribution.ts.
 */
const SCRIPT = `(function(){try{
var K='de_attribution',q=new URLSearchParams(location.search),t=function(k){return (q.get(k)||'').trim().slice(0,120)||null},r=document.referrer?new URL(document.referrer).hostname:null;
var n={utmSource:t('utm_source'),utmMedium:t('utm_medium'),utmCampaign:t('utm_campaign'),utmContent:t('utm_content'),landingPath:location.pathname.slice(0,300),referrerHost:r&&r!==location.hostname?r.slice(0,200):null};
var o=JSON.parse(sessionStorage.getItem(K)||'null');
if(!o||(!o.utmSource&&!o.utmCampaign&&!o.referrerHost&&(n.utmSource||n.utmCampaign)))sessionStorage.setItem(K,JSON.stringify(n));
}catch(e){}})()`;

export const CaptureAttribution = () => <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
