<template>
	<!-- 文档页：整页交给 web-view，顶栏用原生导航栏（深色，同 MT 文档页） -->
	<web-view v-if="src" :src="src"></web-view>
</template>
<script>
import { pageOptions } from "../../js/doc.js";

export default {
	...pageOptions,
};
</script>
