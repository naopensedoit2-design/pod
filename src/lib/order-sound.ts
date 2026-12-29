/**
 * Som de pedido novo do painel (pedido do dono, 28/12): alto o bastante para ouvir da cozinha, sem ser alarme.
 * Feito no navegador, sem arquivo. Pago: subida de 4 notas, 3 vezes (~4 s). Pedido aguardando: "din-don", 2 vezes (~2 s).
 * Cada nota soma harmônicos de sino (o alto-falante do notebook quase não toca grave) e um compressor segura o pico.
 */
const PAGO = { notas: [784, 988, 1175, 1568], passo: 0.13, vezes: 3, intervalo: 1.25 };
const CRIADO = { notas: [1175, 880], passo: 0.28, vezes: 2, intervalo: 1.1 };
const PARCIAIS = [
  [1, 0.6],
  [2, 0.28],
  [3, 0.14],
] as const;

export function tocarPedido(ctx: BaseAudioContext, pago: boolean) {
  const s = pago ? PAGO : CRIADO;
  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.ratio.value = 6;
  const volume = ctx.createGain();
  volume.gain.value = 1;
  compressor.connect(volume);
  volume.connect(ctx.destination);
  const inicio = ctx.currentTime + 0.05;
  for (let v = 0; v < s.vezes; v++) {
    s.notas.forEach((f, i) => {
      const t = inicio + v * s.intervalo + i * s.passo;
      const dura = i === s.notas.length - 1 ? 0.75 : 0.4;
      for (const [mult, peso] of PARCIAIS) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.frequency.value = f * mult;
        o.connect(g);
        g.connect(compressor);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(peso, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
        o.start(t);
        o.stop(t + dura + 0.02);
      }
    });
  }
}
