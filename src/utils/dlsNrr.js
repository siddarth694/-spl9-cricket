// ICC NRR adjustments using independently verified official DLS figures.
// This is not a DLS target generator.
export function dlsNrrInputs(first, second, dls, rateInput) {
 const integer=(v,min)=>Number.isSafeInteger(v)&&v>=min;
 if(!dls||!['revised','abandoned'].includes(dls.kind))throw Error('Missing verified DLS result');
 if(!integer(second.ballsPerOver,1)||first.ballsPerOver!==second.ballsPerOver)throw Error('Invalid over format');
 const chase=rateInput(second);
 if(dls.kind==='abandoned'){
  if(!integer(dls.parScore,0)||!integer(second.legalBalls,1))throw Error('Invalid DLS par score');
  const overs=second.legalBalls/second.ballsPerOver;
  return [{runs:dls.parScore,overs},{runs:second.runs,overs}];
 }
 if(!integer(dls.target,1)||!integer(dls.allocatedBalls,1)||dls.allocatedBalls!==second.maxBalls)throw Error('Invalid revised target or allocation');
 return [{runs:dls.target-1,overs:dls.allocatedBalls/second.ballsPerOver},chase];
}
