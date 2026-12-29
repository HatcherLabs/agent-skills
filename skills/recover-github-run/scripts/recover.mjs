import {cli} from './base.mjs';
import {fromFlags, recover} from './github.mjs';

cli('repo run attempt workflow branch sha live input', options => recover(fromFlags(options), options));
