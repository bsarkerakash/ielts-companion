// Listening registry. Pure data, no DOM.
export const ATTRIBUTION='IELTS Companion Original Practice Test — Not an Official IELTS Examination.';
export const AUDIO_STATUS=['pending_audio','ready'];
export const DIFFICULTIES=['Easy','Medium','Hard'];
const t=(label,kind)=>({label,kind});
export const TYPES={
  'form-completion':t('Form Completion','text'),'note-completion':t('Note Completion','text'),
  'table-completion':t('Table Completion','text'),'sentence-completion':t('Sentence Completion','text'),
  'summary-completion':t('Summary Completion','text'),'short-answer':t('Short-answer Questions','text'),
  'multiple-choice':t('Multiple Choice','choice'),'matching':t('Matching','choice'),
  'map-labelling':t('Map Labelling','choice'),'plan-labelling':t('Plan Labelling','choice')
};
export const FORMATS=['text','number','phone','code','letter'];
export const audioPath=(testId,part)=>`assets/audio/listening/${testId}/part-${part}.mp3`;
