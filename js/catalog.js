// Every piece in the store. Edit names, text and colours here.
// real:true marks a Nior Mystique piece; the rest are mock-ups that fill the store.
// slot: full (one whole look), top, bottom or bag. Any top goes with any bottom.
window.COLORS={
  noir:{name:'Noir',hex:'#19171a'}, rose:{name:'Hot pink',hex:'#cf3f6c'}, wine:{name:'Wine',hex:'#5a1127'},
  pearl:{name:'Pearl',hex:'#e6dcd2'}, blush:{name:'Blush',hex:'#e2a3b2'}, silver:{name:'Silver',hex:'#aeacb2'}
};
window.CATALOG=[
  {id:'suit',real:true,slot:'full',name:'One-shoulder cutout swimsuit',short:'Cutout swimsuit',colors:['noir','rose'],
   text:'A bandeau with one wide strap, two cords that meet at the metal NM ring, and a high-cut V bottom.',
   photos:{noir:['black','sketch'],rose:['pink']}},
  {id:'gown',slot:'full',name:'Veil gown',colors:['wine','noir','pearl','rose'],text:'Floor-length satin with a halter neck, an open back and a high side slit.'},
  {id:'halo',slot:'full',name:'Halo mini dress',colors:['noir','rose','wine'],text:'Long sleeves and a waist cutout held together by the NM ring, borrowed from the swimsuit.'},
  {id:'trench',slot:'full',name:'Midnight trench',colors:['noir','wine','pearl','rose'],text:'A long, high-shine coat with wide lapels and a belt that closes with the NM ring.'},
  {id:'blazer',slot:'full',name:'Nocturne blazer dress',short:'Blazer dress',colors:['noir','pearl','rose'],text:'An oversized blazer worn as a dress, with sharp shoulders and one ring closure.'},
  {id:'corset',slot:'top',name:'Boned corset',colors:['pearl','noir','rose','wine'],text:'A satin corset with a sweetheart edge and stitched boning.'},
  {id:'halter',slot:'top',name:'Monogram halter',colors:['rose','noir','blush','pearl'],text:'A halter bikini top printed all over with the NM ring.'},
  {id:'tee',slot:'top',name:'Ring baby tee',colors:['pearl','rose','blush','silver'],text:'A short, fitted tee with the NM ring on the chest.'},
  {id:'hoodie',slot:'top',name:'Off-duty hoodie',colors:['blush','silver','rose','pearl'],text:'A cropped hoodie with the NM ring on the chest.'},
  {id:'puffer',slot:'top',name:'Eclipse puffer',colors:['rose','noir','silver','pearl'],text:'A short, glossy puffer with deep quilting and a high collar.'},
  {id:'trousers',slot:'bottom',name:'Column trousers',colors:['pearl','noir','rose','wine'],text:'Wide trousers that fall straight to the floor.'},
  {id:'sarong',slot:'bottom',name:'Monogram sarong',colors:['rose','noir','blush','pearl'],text:'A long wrapped skirt, tied at the hip and printed with the NM ring.'},
  {id:'skirt',slot:'bottom',name:'Leather mini skirt',colors:['noir','wine','rose'],text:'A short leather skirt with a small front slit.'},
  {id:'joggers',slot:'bottom',name:'Off-duty joggers',colors:['blush','noir','silver','wine'],text:'Loose joggers gathered at the ankle, made to match the hoodie.'},
  {id:'leggings',slot:'bottom',name:'Second-skin leggings',colors:['noir','wine','rose'],text:'Slim, high-waisted leggings.'},
  {id:'bag',slot:'bag',name:'Halo bag',colors:['rose','noir','silver','wine'],text:'A half-moon shoulder bag with the NM ring set on the front.'}
];
// What each model wears when the store opens.
window.STANDS=[
  {id:'left',name:'Center podium, left',wear:{full:'suit'},color:{suit:'noir'},skin:'brown',hair:'tail'},
  {id:'right',name:'Center podium, right',wear:{full:'suit'},color:{suit:'rose'},skin:'deep',hair:'afro'},
  {id:'a',name:'Left wall, front',wear:{full:'gown'},skin:'deep',hair:'afro'},
  {id:'b',name:'Left wall, middle',wear:{full:'halo'},skin:'tan',hair:'bob'},
  {id:'c',name:'Left wall, back',wear:{top:'corset',bottom:'trousers'},skin:'deep',hair:'long'},
  {id:'d',name:'Back wall, left',wear:{top:'halter',bottom:'sarong'},skin:'tan',hair:'tail'},
  {id:'e',name:'Back wall, right',wear:{full:'trench'},skin:'light',hair:'bob'},
  {id:'f',name:'Right wall, back',wear:{top:'hoodie',bottom:'joggers'},skin:'light',hair:'long'},
  {id:'g',name:'Right wall, middle',wear:{top:'puffer',bottom:'leggings'},skin:'brown',hair:'braid'},
  {id:'h',name:'Right wall, front',wear:{full:'blazer'},skin:'brown',hair:'short'}
];
