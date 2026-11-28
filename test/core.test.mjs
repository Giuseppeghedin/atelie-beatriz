import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../core.js';

const C = globalThis.AtelieCore;

test('Tempos ausentes não viram zero e não geram preço calculado', () => {
  const state = C.fresh();
  assert.equal(C.hours(state.services[1]), null);
  assert.equal(C.quote(state.services[1], state.settings).value, null);
});

test('Preço considera todo o trabalho, custos, tributos, taxas e margem', () => {
  const service = { ...C.fresh().services[1], prep: 2, post: .5, travel: 0, cost: 10 };
  const settings = { hourly: 100, tax: .06, fees: .04, margin: .2 };
  assert.equal(C.hours(service), 3.5);
  assert.ok(Math.abs(C.quote(service, settings).value - 360 / .7) < .001);
  assert.equal(C.quote(service, { ...settings, tax: .8 }).value, null);
});

test('Proposta anual mantém 24 palestras, 12 treinamentos e R$ 10.800', () => {
  const state = C.fresh();
  const events = Array.from({ length: 12 }, (_, month) => C.proposal(2027, month, state.services)).flat();
  assert.equal(events.filter(e => e.serviceId.startsWith('palestra-')).length, 24);
  assert.equal(events.length, 36);
  assert.ok(events.every(e => C.date(e.date).getDay() === 4));
  assert.equal(C.stats(state, events).planned, 10800);
  assert.equal(C.stats(state, events).confirmed, 0);
});

test('Contrato mensal não duplica honorários por ter vários blocos de agenda', () => {
  const state = C.fresh();
  const base = { ...C.proposal(2027, 0, state.services)[0], serviceId: 'fixo', duration: 4 };
  const events = [{ ...base, id: 'a', status: 'previsto' }, { ...base, id: 'b', status: 'confirmado' }, { ...base, id: 'c', status: 'realizado' }];
  const result = C.stats(state, events);
  assert.equal(result.planned, 2000);
  assert.equal(result.confirmed, 2000);
  assert.equal(result.total, 12);
});

test('Conflitos reconhecem sobreposição e permitem blocos consecutivos', () => {
  const state = C.fresh(), events = C.proposal(2027, 0, state.services);
  assert.equal(C.conflicts(events, { ...events[0], id: 'novo', time: '14:30' }).length, 1);
  assert.equal(C.conflicts(events, { ...events[0], id: 'novo', time: '15:00' }).length, 0);
});

test('Backups validam referências, datas e identificadores duplicados', () => {
  const state = C.fresh();
  state.events = C.proposal(2027, 0, state.services);
  assert.doesNotThrow(() => C.validate(state));
  assert.throws(() => C.validate({ ...state, events: [{ ...state.events[0], date: '2027-02-30' }] }));
  assert.throws(() => C.validate({ ...state, events: [{ ...state.events[0], serviceId: 'ausente' }] }));
  assert.throws(() => C.validate({ ...state, services: [state.services[0], state.services[0]] }));
});

