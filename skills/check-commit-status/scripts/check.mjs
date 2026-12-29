#!/usr/bin/env node
import {cli} from './base.mjs';
import {commitStatus} from './status.mjs';

cli('repo sha live input', options => commitStatus(options,options));
