// Hand-off after submission and from history. setReviewLauncher(fn) can replace the review screen, e.g. in tests.
let launcher=null;
export const setReviewLauncher=fn=>{launcher=typeof fn==='function'?fn:null};
export async function openWritingReview(attemptId,{el,back}={}){
  if(launcher)return launcher(attemptId,{el,back});
  return (await import('./review-view.js')).mountReview(attemptId,{el,back});
}
