
const regex = /(\d)[ \t\u00A0\u3000]+(?=\d)/g;
const testCase1 = "2 0 2 5";
console.log('Original 1:', testCase1);
console.log('Cleaned 1:', testCase1.replace(regex, '$1').replace(regex, '$1'));

const testCase2 = "2 02 5";
console.log('Original 2:', testCase2);
console.log('Cleaned 2:', testCase2.replace(regex, '$1').replace(regex, '$1'));

const testCase3 = "1 3 - 1 9";
console.log('Original 3:', testCase3);
let clean3 = testCase3.replace(regex, '$1').replace(regex, '$1');
clean3 = clean3.replace(/(\d)[ \t]*-[ \t]*(\d)/g, '$1-$2');
console.log('Cleaned 3:', clean3);
