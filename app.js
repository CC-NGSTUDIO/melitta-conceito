// Melitta (conceito) · página de vendas. JS puro, sem build.
const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
const celular = matchMedia("(max-width: 768px)").matches;
const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
const brl = (v) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* Catálogo: preços da loja Melitta consultados em 03/12/2026 */
const PRODUTOS = {
  tradicional: { nome: "Tradicional 500 g", de: 25.90, por: 24.60, img: "assets/pacote/tradicional/frente.webp" },
  extraforte: { nome: "Extraforte 500 g", de: 25.90, por: 24.60, img: "assets/pacote/extraforte/frente.webp" },
  descafeinado: { nome: "Descafeinado 250 g", por: 25.90, img: "assets/pacote/descafeinado/frente.webp" },
  kit: { nome: "Kit: Tradicional 500 g + Filtro 103 + Suporte 103 preto", de: 46.70, por: 41.10, img: "assets/produtos/kit-1.webp?v=2" },
  capsula: { nome: "Espresso Intenso, 10 cápsulas", por: 22.90, img: "assets/pacote/capsula/frente.webp" },
  cerrado: { nome: "Cerrado 250 g", por: 25.90, img: "assets/produtos/cerrado-1.webp" },
  filtro103: { nome: "Filtro de papel 103", por: 5.90, img: "assets/pacote/filtro103/frente.webp" },
  suporte: { nome: "Suporte 100 vermelho", de: 9.90, por: 8.42, img: "assets/produtos/suporte-1.webp" },
  chaleira: { nome: "Chaleira Barista 700 ml", de: 289.90, por: 246.42, img: "assets/produtos/chaleira-1.webp" },
  garrafa: { nome: "Garrafa térmica vermelha 1,5 L", de: 249.90, por: 212.42, img: "assets/produtos/garrafa-1.webp" },
};

/* Selo de desconto ao lado do preço "por" */
$$(".item").forEach((it) => {
  const p = PRODUTOS[it.dataset.id];
  if (p?.de) $(".preco", it).insertAdjacentHTML("beforeend", `<span class="off">-${Math.round((1 - p.por / p.de) * 100)}%</span>`);
});

/* 1. Entrada do hero: grãos se espalham e as palavras sobem, uma vez só */
const hero = $("#topo");
if (!reduzido) {
  document.documentElement.classList.add("js-anima");
  $$(".grao").forEach((g, i) => (g.style.transitionDelay = `${0.15 + i * 0.05}s`));
  requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add("entrou")));
}

/* 2. Motor 3D: um único renderizador WebGL desenha todas as caixas, cada uma no seu canvas 2D */
const FACES = ["lado-b", "lado-a", "topo", "base", "frente", "verso"]; // +x, -x, +y, -y, +z, -z
const MEDIDAS = { capsula: [440, 860, 185], filtro103: [600, 860, 120], padrao: [516, 872, 284] };
let motorP = null;
function motor() {
  return motorP ||= import("https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js").then((T) => {
    const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    r.outputColorSpace = T.SRGBColorSpace; r.setPixelRatio(1);
    const cena = new T.Scene();
    cena.add(new T.AmbientLight(0xfff6ea, 1.55));
    const sol = new T.DirectionalLight(0xffeedd, 2.1); sol.position.set(-3, 2.5, 3.2); cena.add(sol);
    const cam = new T.PerspectiveCamera(30, 1, 0.1, 50); cam.position.set(0, 0, 5.6);
    return { T, r, cena, cam, loader: new T.TextureLoader() };
  });
}

class Caixa {
  constructor(el) {
    this.el = el; this.id = el.dataset.caixa; this.hero = el.hasAttribute("data-hero");
    this.base = this.hero ? -0.42 : -0.55; this.rotY = this.base; this.extra = 0; this.rotX = -0.1; this.rotZ = this.hero ? -0.06 : 0;
    this.incX = 0; this.incZ = 0; this.vel = 0; this.anim = 0; this.arrastando = false;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); this.iniciar(); } }, { rootMargin: "250px" });
    io.observe(el);
  }
  async iniciar() {
    let M; try { M = await motor(); } catch { return; } // sem rede: fica a foto de frente
    this.M = M; const T = M.T;
    const [w, h, d] = MEDIDAS[this.id] || MEDIDAS.padrao, H = 2;
    const tx = await Promise.all(FACES.map((f) => new Promise((ok) => M.loader.load(`assets/pacote/${this.id}/${f}.webp`, (t) => {
      t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; ok(t);
    }, undefined, () => ok(null)))));
    this.mesh = new T.Mesh(new T.BoxGeometry(H * w / h, H, H * d / h), tx.map((t) => new T.MeshStandardMaterial({ map: t, color: t ? 0xffffff : 0x8a6a50, roughness: 0.55 })));
    this.tela = document.createElement("canvas"); this.ctx = this.tela.getContext("2d");
    this.el.prepend(this.tela);
    new ResizeObserver(() => this.ajustar()).observe(this.el); this.ajustar();
    this.el.classList.add("pronto");
    this.ligar();
    if (reduzido) this.desenhar(); else { this.rotY = this.base - Math.PI * 1.25; this.girarPara(this.base, this.hero ? 1800 : 1300); }
  }
  ajustar() {
    const r = this.el.getBoundingClientRect(); if (!r.width) return;
    const d = Math.min(devicePixelRatio, 2);
    this.tela.width = Math.round(r.width * d); this.tela.height = Math.round(r.height * d); this.desenhar();
  }
  desenhar() {
    if (!this.mesh || !this.tela.width) return;
    const { r, cena, cam } = this.M, W = this.tela.width, H = this.tela.height;
    this.mesh.rotation.set(this.rotX + this.incX, this.rotY + this.extra, this.rotZ + this.incZ);
    cena.add(this.mesh);
    r.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); r.render(cena, cam);
    cena.remove(this.mesh);
    this.ctx.clearRect(0, 0, W, H); this.ctx.drawImage(r.domElement, 0, 0);
  }
  pedir() { if (!this.pedido) this.pedido = requestAnimationFrame(() => { this.pedido = 0; this.desenhar(); }); }
  girarPara(alvo, ms) {
    cancelAnimationFrame(this.anim);
    if (reduzido) { this.rotY = alvo; return this.desenhar(); }
    const de = this.rotY, t0 = performance.now();
    const passo = (t) => {
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      this.rotY = de + (alvo - de) * e; this.desenhar();
      if (k < 1) this.anim = requestAnimationFrame(passo);
    };
    this.anim = requestAnimationFrame(passo);
  }
  ligar() {
    const el = this.el; let ultimo = 0, t = 0;
    el.addEventListener("pointerdown", (e) => {
      this.arrastando = true; ultimo = e.clientX; t = performance.now(); this.vel = 0;
      cancelAnimationFrame(this.anim); el.setPointerCapture(e.pointerId);
    });
    el.addEventListener("pointermove", (e) => {
      if (this.arrastando) {
        const dx = e.clientX - ultimo, agora = performance.now();
        this.rotY += dx * 0.012; this.vel = (dx * 0.012) / Math.max(16, agora - t) * 16; ultimo = e.clientX; t = agora; this.pedir();
      } else if (mouse && !reduzido) { // inclina na direção do mouse
        const r = el.getBoundingClientRect();
        this.incX = ((e.clientY - r.top) / r.height - 0.5) * 0.35; this.incZ = -((e.clientX - r.left) / r.width - 0.5) * 0.12; this.pedir();
      }
    });
    const soltar = () => {
      if (!this.arrastando) return; this.arrastando = false;
      if (reduzido) return;
      const inercia = () => { this.vel *= 0.93; this.rotY += this.vel; this.desenhar(); if (Math.abs(this.vel) > 0.002) this.anim = requestAnimationFrame(inercia); };
      this.anim = requestAnimationFrame(inercia);
    };
    el.addEventListener("pointerup", soltar); el.addEventListener("pointercancel", soltar);
    el.addEventListener("pointerleave", () => {
      if (this.arrastando || (!this.incX && !this.incZ)) return;
      const x0 = this.incX, z0 = this.incZ, t0 = performance.now();
      const volta = (tt) => { const k = Math.min(1, (tt - t0) / 500), e = 1 - Math.pow(1 - k, 3); this.incX = x0 * (1 - e); this.incZ = z0 * (1 - e); this.desenhar(); if (k < 1) requestAnimationFrame(volta); };
      requestAnimationFrame(volta);
    });
    el.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault(); this.girarPara(this.rotY + (e.key === "ArrowRight" ? 1 : -1) * Math.PI / 2, 500);
    });
  }
}
const caixas = $$(".caixa3d").map((el) => new Caixa(el));
const caixaHero = caixas.find((c) => c.hero);

/* 3. Giro de fotos: cada arraste troca para o próximo ângulo real e inclina a foto */
$$(".giro").forEach((el) => {
  const fotos = $$("img", el), n = fotos.length, PASSO = 70;
  let i = 0, acc = 0, ultimo = 0, ativo = false;
  const mostrar = (k) => { if (k === i) return; fotos[i].classList.remove("ativa"); fotos[k].classList.add("ativa"); i = k; };
  const inclinar = (rx, ry) => { el.style.setProperty("--rx", `${rx}deg`); el.style.setProperty("--ry", `${ry}deg`); };
  el.addEventListener("pointerdown", (e) => { ativo = true; ultimo = e.clientX; el.classList.add("arrastando"); el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", (e) => {
    if (ativo) {
      acc += e.clientX - ultimo; ultimo = e.clientX;
      if (n > 1) {
        const k = Math.floor(acc / PASSO); mostrar(((k % n) + n) % n);
        inclinar(0, ((acc - k * PASSO) / PASSO - 0.5) * 34); // o ângulo "anda" entre uma foto e a próxima
      } else inclinar(0, Math.max(-28, Math.min(28, acc * 0.3)));
    } else if (mouse && !reduzido) {
      const r = el.getBoundingClientRect();
      inclinar(-((e.clientY - r.top) / r.height - 0.5) * 14, ((e.clientX - r.left) / r.width - 0.5) * 22);
    }
  });
  const soltar = () => { if (!ativo) return; ativo = false; el.classList.remove("arrastando"); inclinar(0, 0); if (n === 1) acc = 0; };
  el.addEventListener("pointerup", soltar); el.addEventListener("pointercancel", soltar);
  el.addEventListener("pointerleave", () => { if (!ativo) inclinar(0, 0); });
  el.addEventListener("keydown", (e) => {
    const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return;
    e.preventDefault();
    if (n > 1) mostrar((i + d + n) % n);
    inclinar(0, d * 16); setTimeout(() => inclinar(0, 0), 260);
  });
});

/* 4. Palco: o pacote 3D vira vídeo e a rolagem passa o café (126 quadros com transparência, 1080p recortados)
   pacote solta o pó no filtro → o filtro encaixa na máquina → a máquina passa o café no copo Melitta */
const ritual = hero;
const pacoteEl = $(".hero-pacote", ritual);
const TOTAL = 126, INICIO = 0.05, FIM = 0.97; // trecho da rolagem em que o vídeo toca
const CORTES = [3, 46, 78]; // quadro em que começa cada capítulo (1, 2, 3)
const CHAVES = [0, 40, 77, 125]; // movimento reduzido: um quadro parado por capítulo
// O 1º quadro foi renderizado com a janela em 1280x720: o pacote tinha 619,19 px de altura e centro em y = 338,4
// (o recorte do vídeo começa em y = 2). Com isso o vídeo é desenhado exatamente onde o pacote 3D está.
const K0 = { altura: 619.19, centroY: 336.4, lado: 720 };
class Quadros {
  constructor(canvas, molde) {
    this.c = canvas; this.ctx = canvas.getContext("2d"); this.molde = molde; this.img = []; this.atual = -1;
    new ResizeObserver(() => { this.ajustar(); if (this.atual >= 0) this.desenhar(this.atual, true); }).observe(canvas);
  }
  carregar(i) {
    if (!this.img[i]) { const im = new Image(); im.decoding = "async"; im.src = this.molde.replace("{n}", String(i + 1).padStart(4, "0")); im.onload = () => { if (i === this.alvo) this.desenhar(i, true); }; this.img[i] = im; }
    return this.img[i];
  }
  pronto(i) { const im = this.img[i]; return !!(im?.complete && im.naturalWidth); }
  ajustar() {
    const r = this.c.getBoundingClientRect(), d = Math.min(devicePixelRatio, 1.5);
    this.c.width = Math.round(r.width * d); this.c.height = Math.round(r.height * d); this.d = d;
    const p = pacoteEl.getBoundingClientRect(), D = K0.lado * p.height / K0.altura;
    this.geo = { x: p.left - r.left + p.width / 2 - D / 2, y: p.top - r.top + p.height / 2 - K0.centroY * D / K0.lado, D };
  }
  limpar() { this.ctx.clearRect(0, 0, this.c.width, this.c.height); this.atual = -1; }
  desenhar(i, forcar = false) {
    this.alvo = i; if (i === this.atual && !forcar) return true;
    let im = this.carregar(i);
    if (!this.pronto(i)) { im = null; for (let k = 1; k < 16; k++) if (this.pronto(i - k)) { im = this.img[i - k]; break; } if (!im) return false; }
    const { x, y, D } = this.geo, d = this.d, h = D * im.naturalHeight / im.naturalWidth;
    this.ctx.clearRect(0, 0, this.c.width, this.c.height); this.ctx.drawImage(im, x * d, y * d, D * d, h * d); this.atual = i;
    return true;
  }
}
const q = new Quadros($(".ritual-tela", ritual), `assets/frames/ritual/${celular ? "mobile" : "desktop"}/f_{n}.webp?v=6`);
const gigas = $$(".giga-cap", ritual), caps = $$(".cap", ritual), trilho = $$(".trilho i", ritual);
let cap = -1, baixando = false;
function baixar() { // os quadros descem em ordem, 4 de cada vez, só depois que a pessoa começa a rolar
  if (baixando) return; baixando = true;
  if (reduzido) return CHAVES.forEach((k) => q.carregar(k));
  let k = 0; const proximo = () => { if (k >= TOTAL) return; const im = q.carregar(k++); if (q.pronto(k - 1)) return proximo(); im.addEventListener("load", proximo, { once: true }); im.addEventListener("error", proximo, { once: true }); };
  for (let j = 0; j < 4; j++) proximo();
}
addEventListener("scroll", baixar, { passive: true, once: true });
addEventListener("pointerdown", baixar, { once: true });
q.ajustar();
const ease = (k) => 1 - Math.pow(1 - k, 3);
ritual.atualizar = () => {
  const r = ritual.getBoundingClientRect(), curso = r.height - innerHeight;
  if (r.bottom < 0) return;
  const p = Math.min(1, Math.max(0, -r.top / curso));
  let c = 0, f = -1;
  if (p >= INICIO) {
    if (reduzido) { c = p < 0.36 ? 1 : p < 0.68 ? 2 : 3; f = CHAVES[c]; }
    else { f = Math.round(Math.min(1, (p - INICIO) / (FIM - INICIO)) * (TOTAL - 1)); c = f < CORTES[0] ? 0 : f < CORTES[1] ? 1 : f < CORTES[2] ? 2 : 3; }
  }
  // o pacote 3D só some quando o quadro do vídeo já está pronto para entrar no lugar dele
  const desenhou = f >= 0 && q.desenhar(f);
  ritual.classList.toggle("passou", desenhou);
  if (!desenhou) {
    q.limpar();
    if (caixaHero?.mesh && !reduzido && !caixaHero.arrastando) { // leva o pacote, aos poucos, para a pose do 1º quadro
      const k = ease(Math.min(1, p / INICIO)), volta = Math.PI * 2;
      const alvo = caixaHero.base + Math.round((caixaHero.rotY - caixaHero.base) / volta) * volta;
      caixaHero.extra = (alvo - caixaHero.rotY) * k; caixaHero.incX *= 1 - k; caixaHero.incZ *= 1 - k; caixaHero.pedir();
    }
  }
  if (c !== cap) {
    cap = c; ritual.dataset.cap = c;
    gigas.forEach((w) => w.classList.toggle("ativa", +w.dataset.c === c));
    caps.forEach((w) => w.classList.toggle("ativo", +w.dataset.c === c));
    trilho.forEach((w, k) => w.classList.toggle("cheio", k <= c));
    ligarGraos();
  }
};

/* 5. Grãos flutuando o tempo todo, como num vídeo (só transform; para fora da tela, com a aba oculta ou movimento reduzido) */
const graos = $$(".grao", ritual).map((g, i) => {
  const d = parseFloat(g.style.getPropertyValue("--d"));
  return { img: $("img", g), d, fase: i * 1.73, vel: 0.55 + (i % 5) * 0.11, amp: 7 + d * 16, giro: (i % 2 ? 1 : -1) * (4 + d * 8) };
});
let mx = 0, my = 0, laco = 0, palcoNaTela = true;
const rodando = () => !reduzido && palcoNaTela && !document.hidden && cap <= 1;
function flutuar(t) {
  laco = 0;
  const s = t / 1000, y = Math.max(0, scrollY - ritual.offsetTop);
  for (const g of graos) {
    const dx = Math.sin(s * g.vel + g.fase) * g.amp + mx * g.d * 26;
    const dy = Math.cos(s * g.vel * 0.8 + g.fase) * g.amp * 1.3 + my * g.d * 16 - y * g.d * 0.35;
    const rot = Math.sin(s * 0.45 * g.vel + g.fase) * 22 + s * g.giro;
    g.img.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) rotate(${rot.toFixed(1)}deg)`;
  }
  if (rodando()) laco = requestAnimationFrame(flutuar);
}
function ligarGraos() { if (!laco && rodando()) laco = requestAnimationFrame(flutuar); }
new IntersectionObserver((e) => { palcoNaTela = e[0].isIntersecting; ligarGraos(); }).observe(ritual);
document.addEventListener("visibilitychange", ligarGraos);
if (mouse && !reduzido) ritual.addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

/* Rolagem: palco e faixa (um único rAF por quadro) */
const faixa = $(".faixa-texto");
let pedido = 0;
function rolar() {
  pedido = 0;
  if (faixa && !reduzido) {
    const r = faixa.parentElement.getBoundingClientRect();
    if (r.bottom > 0 && r.top < innerHeight) { const p = (innerHeight - r.top) / (innerHeight + r.height); faixa.style.transform = `translate3d(${-p * 40}%, 0, 0)`; }
  }
  ritual.atualizar();
}
const agendar = () => { if (!pedido) pedido = requestAnimationFrame(rolar); };
addEventListener("scroll", agendar, { passive: true });
addEventListener("resize", () => { q.ajustar(); q.atual = -1; agendar(); });
rolar();

/* 6. Filtros da grade */
const filtros = $$("[data-filtro]");
function filtrar(tipo) {
  filtros.forEach((b) => b.setAttribute("aria-pressed", b.dataset.filtro === tipo));
  $$(".item").forEach((it) => (it.hidden = tipo !== "todos" && it.dataset.tipo !== tipo));
  caixas.forEach((c) => c.tela && requestAnimationFrame(() => c.ajustar()));
}
filtros.forEach((b) => b.addEventListener("click", () => filtrar(b.dataset.filtro)));
$$("[data-ir-filtro]").forEach((a) => a.addEventListener("click", () => filtrar(a.dataset.irFiltro)));

/* 7. Carrinho de demonstração: nada sai da página, nenhum dado é pedido */
const carrinho = new Map();
try { for (const [id, q] of JSON.parse(sessionStorage.getItem("melitta-carrinho") || "[]")) if (PRODUTOS[id]) carrinho.set(id, q); } catch {}
const painel = $("#carrinho"), veu = $(".veu"), btnCarrinho = $(".btn-carrinho"), lista = $(".carrinho-lista", painel);
const btnFinalizar = $(".btn-finalizar", painel), demo = $(".demo", painel), aviso = $(".aviso");
let voltaFoco = null, avisoT = 0;

function salvar() { try { sessionStorage.setItem("melitta-carrinho", JSON.stringify([...carrinho])); } catch {} }
function desenharCarrinho() {
  let total = 0, economia = 0, itens = 0;
  lista.innerHTML = [...carrinho].map(([id, qt]) => {
    const p = PRODUTOS[id]; total += p.por * qt; economia += ((p.de || p.por) - p.por) * qt; itens += qt;
    return `<li class="linha"><img src="${p.img}" alt="" width="64" height="64"><div><p class="linha-nome">${p.nome}</p><p class="linha-preco">${brl(p.por)} cada</p></div>
      <div class="qtd"><button type="button" data-menos="${id}" aria-label="Tirar um ${p.nome}"><svg aria-hidden="true"><use href="#i-menos"/></svg></button><output aria-label="Quantidade">${qt}</output><button type="button" data-mais="${id}" aria-label="Pôr mais um ${p.nome}"><svg aria-hidden="true"><use href="#i-soma"/></svg></button></div></li>`;
  }).join("");
  $(".carrinho-vazio", painel).hidden = itens > 0;
  $(".total b", painel).textContent = brl(total);
  const ec = $(".economia", painel); ec.hidden = economia < 0.005; $("b", ec).textContent = brl(economia);
  btnFinalizar.disabled = itens === 0;
  $(".conta b", btnCarrinho).textContent = itens;
  demo.hidden = true;
}
function avisar(txt) {
  if (!painel.hidden) return; // com a gaveta aberta o próprio carrinho já mostra
  aviso.textContent = txt; aviso.classList.add("mostra");
  clearTimeout(avisoT); avisoT = setTimeout(() => aviso.classList.remove("mostra"), 2200);
}
function adicionar(id, botao, silencioso = false) {
  carrinho.set(id, (carrinho.get(id) || 0) + 1); salvar(); desenharCarrinho();
  if (!silencioso) avisar(`${PRODUTOS[id].nome} no carrinho`);
  if (!reduzido) { btnCarrinho.classList.add("pulou"); setTimeout(() => btnCarrinho.classList.remove("pulou"), 300); }
  if (botao?.classList.contains("btn-add")) {
    const span = $("span", botao), antes = span.textContent;
    botao.classList.add("ok"); span.textContent = "No carrinho";
    setTimeout(() => { botao.classList.remove("ok"); span.textContent = antes; }, 1600);
  }
}
function abrir() {
  voltaFoco = document.activeElement; aviso.classList.remove("mostra");
  painel.hidden = veu.hidden = false;
  requestAnimationFrame(() => { painel.classList.add("aberto"); veu.classList.add("aberto"); });
  document.body.style.overflow = "hidden";
  $("[data-fechar]", painel).focus();
}
function fechar() {
  painel.classList.remove("aberto"); veu.classList.remove("aberto");
  document.body.style.overflow = "";
  setTimeout(() => { painel.hidden = veu.hidden = true; }, reduzido ? 0 : 450);
  voltaFoco?.focus?.();
}
$$("[data-add]").forEach((b) => b.addEventListener("click", () => { const abre = b.hasAttribute("data-abrir"); adicionar(b.dataset.add, b, abre); if (abre) abrir(); }));
btnCarrinho.addEventListener("click", abrir);
veu.addEventListener("click", fechar);
$$("[data-fechar]", painel).forEach((b) => b.addEventListener("click", fechar));
lista.addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  const id = b.dataset.mais || b.dataset.menos, q = (carrinho.get(id) || 0) + (b.dataset.mais ? 1 : -1);
  q > 0 ? carrinho.set(id, q) : carrinho.delete(id); salvar(); desenharCarrinho();
  const de = $(`[data-${b.dataset.mais ? "mais" : "menos"}="${id}"]`, lista) || $("[data-fechar]", painel); de.focus();
});
btnFinalizar.addEventListener("click", () => { demo.hidden = false; demo.focus(); });
painel.addEventListener("keydown", (e) => {
  if (e.key === "Escape") return fechar();
  if (e.key !== "Tab") return;
  const foco = $$("button:not([disabled]), a[href], [tabindex='-1']:not([hidden])", painel).filter((x) => x.offsetParent);
  const a = foco[0], z = foco[foco.length - 1];
  if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
});
desenharCarrinho();
