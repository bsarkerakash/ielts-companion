// Listening bank API. Invalid tests are never listed.
import {validateTest} from './validators/test.js';
import stub from './tests/test-001.js';
export * from './schemas/types.js';
export {markAnswer} from './validators/answer.js';
export const listTests=()=>[stub].filter(t=>!validateTest(t).length);
export const getTest=id=>listTests().find(t=>t.id===id)||null;
export const canStartExam=t=>t?.audioStatus==='ready'&&!t.partial;
