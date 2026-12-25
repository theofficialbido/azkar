import { parseCounts } from '../progressCounts';

it('reads stored counts', () => {
  expect(parseCounts('{"a":3,"b":1}')).toEqual({ a: 3, b: 1 });
});

it.each([null, '', 'null', '5', '"x"', '[1,2]', '{bad'])('starts over for %p', (raw) => {
  expect(parseCounts(raw)).toEqual({});
});

it('drops counts that are not positive whole numbers', () => {
  expect(parseCounts('{"a":"3","b":-1,"c":1.5,"d":null,"e":2}')).toEqual({ e: 2 });
});
