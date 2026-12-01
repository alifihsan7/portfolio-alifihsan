/** 640px copies of the project screenshots live in public/img/small/. Add one there for every new thumbnail. */
export const small = (src: string) => src.replace("/img/", "/img/small/");

export const srcset = (src: string) => `${small(src)} 640w, ${src} 1200w`;
