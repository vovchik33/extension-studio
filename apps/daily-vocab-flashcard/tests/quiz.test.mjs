import test from 'node:test';
import assert from 'node:assert/strict';
import { quizChoices } from '../src/utils/quiz.ts';
const card = (id, text) => ({ id, native: { text } });
test('quiz offers one correct translation and three distinct distractors from the same topic and level', () => {
  const current = card('hotel:room', 'Room');
  const cards = [current, card('hotel:key','Key'), card('hotel:bed','Bed'), card('hotel:door','Door'), card('hotel:duplicate',' room '), card('home:window','Window'), card('B1:hotel:suite','Suite')];
  const options = quizChoices(current, cards, () => 0.5);
  assert.equal(options.length,4);
  assert.deepEqual(new Set(options),new Set(['Room','Key','Bed','Door']));
  assert.equal(options.filter(text=>text==='Room').length,1);
});
test('quiz shuffles correct-answer placement and handles short custom topics without duplicate choices', () => {
  const current = card('hotel:room','Room');
  const cards = [current,card('hotel:key','Key'),card('hotel:bed','Bed'),card('hotel:door','Door')];
  assert.notEqual(quizChoices(current,cards,()=>0).indexOf('Room'),quizChoices(current,cards,()=>0.99).indexOf('Room'));
  assert.deepEqual(quizChoices(current,[current]),['Room']);
});
