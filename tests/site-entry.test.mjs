import test from "node:test";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
const {destination}=createRequire(import.meta.url)("../core/site-entry.js");
const pages="https://lovesky514514-cmd.github.io/ML-Learning-Preview/";
const classroom="https://ml-learning-classroom-demo.lovesky514514.workers.dev/";
test("GitHub Pages 与课堂共享入口并保留章节定位",()=>{
 assert.equal(destination(pages+"#lab/04/backprop"),classroom+"#lab/04/backprop");
 assert.equal(destination(pages+"index.html#learn/03"),classroom+"#learn/03");
 assert.equal(destination(pages+"teacher.html"),classroom+"teacher.html");
 assert.equal(destination(pages+"?preview=1#learn"),null);
 assert.equal(destination(classroom+"#learn"),null);
 assert.equal(destination("http://localhost:8080/"),null);
 assert.equal(destination(pages+"core/motion-sample/"),null);
 assert.equal(destination(pages+"?name=private"),classroom);
});
