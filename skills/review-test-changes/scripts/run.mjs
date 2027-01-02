import {cli} from './base.mjs';
import {git} from './local.mjs';
import {compareBaseline} from './baseline.mjs';
cli('baseline watch',({baseline,watch})=>compareBaseline(git('rev-parse','--show-toplevel').trimEnd(),baseline,{details:true,watch:watch?.split(',')}));
