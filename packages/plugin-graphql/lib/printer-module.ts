import {
	type DefinitionsMap,
	getRootTypeNames,
	type ModuleRegistry,
	type RootTypes,
} from '@baeta/util-graphql';
import { join, makeRelativePathForImport } from '@baeta/util-path';
import { pascalCase } from 'change-case';
import type { FieldInfoMap } from './field-info.ts';
import { namespace } from './namespace.ts';
import { printFieldTsdoc, printScalarTsdoc, printTypeTsdoc, withTsdoc } from './printer-tsdoc.ts';
import { getArgsTypeName } from './printer-types.ts';
import { buildBlock, buildCodeBlock, indent } from './printer-utils.ts';

export interface ModulePrinterConfig {
	registry: ModuleRegistry;
	fieldInfo: FieldInfoMap;
	globalDefinitions: DefinitionsMap;
	deprecatedTsdoc: boolean;
	typesDir: string;
	modulesDir: string;
	moduleDefinitionName: string;
	importExtension: '.ts' | '.js' | '';
	roots: RootTypes;
}

export function printModuleIndexStarter(config: ModulePrinterConfig, moduleName: string): string {
	const typeEntries = Object.entries(config.registry.picks.objects);
	const types = typeEntries.map(([typeName]) => typeName);

	return [
		printModuleIndexImports(config, moduleName),
		printModuleIndexDestructuredTypes(moduleName, types),
		...typeEntries.map(([typeName, fields]) => printModuleIndexType(config, typeName, fields)),
		printModuleIndexSchema(moduleName, types, config.registry.defined.scalars),
	]
		.filter((el) => el != null)
		.join('\n\n');
}

export function printModuleImports(config: ModulePrinterConfig, moduleName: string) {
	const typesDir = makeRelativePathForImport(join(config.modulesDir, moduleName), config.typesDir);
	const hasTypes = config.registry.defined.objects.length > 0;
	const hasScalars = config.registry.defined.scalars.length > 0;
	return [
		`import * as ${namespace.sdk} from "@baeta/core/sdk";`,
		hasScalars ? `import type * as ${namespace.graphql} from "graphql";` : null,
		hasTypes
			? `import type * as ${namespace.globalTypes} from "${typesDir}/types${config.importExtension}";`
			: null,
		`import type * as ${namespace.userTypes} from "../types${config.importExtension}";`,
	]
		.filter((el) => el != null)
		.join('\n');
}

export function printBaetaModuleTypes(config: ModulePrinterConfig) {
	return buildBlock({
		name: 'export interface BaetaModuleTypes',
		lines: [
			buildBlock({
				name: 'Builders:',
				lines: printBaetaModuleTypesForFields(config, false),
			}),
			buildBlock({
				name: 'Factories:',
				lines: [
					...printBaetaModuleTypesForFields(config, true),
					...printBaetaModuleTypesScalars(config),
				],
			}),
		],
	});
}

function printModuleIndexDestructuredTypes(moduleName: string, types: string[]) {
	return `const { ${types.join(', ')} } = ${pascalCase(moduleName)}Module;`;
}

function printModuleIndexImports(config: ModulePrinterConfig, moduleName: string) {
	const hasScalars = config.registry.defined.scalars.length > 0;
	const moduleImport = `import { ${pascalCase(moduleName)}Module } from "./${config.moduleDefinitionName}${config.importExtension}";`;
	if (!hasScalars) {
		return moduleImport;
	}
	return [`import { GraphQLScalarType } from "graphql";`, moduleImport].join('\n');
}

function printModuleIndexSchema(moduleName: string, types: string[], scalars: string[]) {
	const printedTypes = [
		...types.map((typeName) => `${typeName}: ${typeName}Resolver,`),
		...scalars.map(
			(scalarName) => `${scalarName}: new GraphQLScalarType({ name: '${scalarName}' }),`,
		),
	]
		.map(indent(2))
		.join('\n');

	return `export default ${pascalCase(moduleName)}Module.$schema({
${printedTypes}
});`;
}

function printModuleIndexType(config: ModulePrinterConfig, typeName: string, fields: string[]) {
	const printedFields = fields
		.map((fieldName) => printModuleIndexTypeField(config.roots, typeName, fieldName))
		.map(indent(2))
		.join('\n');

	return `const ${typeName}Resolver = ${typeName}.$fields({
${printedFields}
});`;
}

function printModuleIndexTypeField(roots: RootTypes, typeName: string, fieldName: string) {
	if (typeName === roots.query || typeName === roots.mutation) {
		return `${fieldName}: ${typeName}.${fieldName}.resolve((params) => {
  // Implement resolver logic here
}),`;
	}

	if (typeName === roots.subscription) {
		return `${fieldName}: ${typeName}.${fieldName}
  .subscribe((params) => {
    // Implement subscribe logic here
  })
  .resolve((params) => {
    // Implement resolver logic here
  }),`;
	}

	return `${fieldName}: ${typeName}.${fieldName}.key('${fieldName}'),`;
}

function printBaetaModuleTypesForFields(config: ModulePrinterConfig, isFactory: boolean) {
	return config.registry.defined.objects
		.map((typeName) => printObjectTypeModuleType(config, typeName, isFactory))
		.filter(Boolean);
}

function printObjectTypeModuleType(
	config: ModulePrinterConfig,
	typeName: string,
	isFactory: boolean,
) {
	const object = config.registry.picks.objects[typeName];
	if (!object) {
		return '';
	}
	const parentType = getParentType(config.roots, typeName);
	const contextType = getContextType();
	const infoType = getInfoType();
	const definition = config.globalDefinitions.objectTypeMap.get(typeName);
	const tsdoc = definition == null ? null : printTypeTsdoc(definition);
	const moduleType = isFactory
		? `${typeName}: ${namespace.sdk}.TypeCompilerFactory<${parentType}, ${contextType}, ${infoType}, BaetaModuleObjectTypeFields['${typeName}']['Factory']>`
		: `${typeName}: ${namespace.sdk}.TypeMethods<${parentType}, ${contextType}, ${infoType}, BaetaModuleObjectTypeFields['${typeName}']['Builder'], BaetaModuleObjectTypeFields['${typeName}']['Factory']>`;
	return withTsdoc(tsdoc, moduleType);
}

function printBaetaModuleTypesScalars(config: ModulePrinterConfig) {
	return config.registry.defined.scalars.map((scalar) => {
		const definition = config.globalDefinitions.scalarTypeMap.get(scalar);
		const tsdoc = definition == null ? null : printScalarTsdoc(definition);
		return withTsdoc(tsdoc, `${scalar}: ${namespace.graphql}.GraphQLScalarType`);
	});
}

export function printModuleObjectTypeFields(config: ModulePrinterConfig) {
	const objects = config.registry.defined.objects
		.map((typeName) => printObjectTypeFields(config, typeName, config.registry.picks.objects))
		.filter(Boolean);
	if (objects.length === 0) {
		return '';
	}
	return buildBlock({
		name: 'interface BaetaModuleObjectTypeFields',
		lines: objects,
	});
}

function printObjectTypeFields(
	config: ModulePrinterConfig,
	typeName: string,
	objects: Record<string, string[] | undefined>,
) {
	const fields = objects[typeName];
	if (!fields || fields.length === 0) {
		return '';
	}
	const fieldsBuilders = fields.map((field) =>
		printObjectTypeFieldBuilders(config, typeName, field),
	);
	const fieldsFactories = fields.map((field) =>
		printObjectTypeFieldFactories(config, typeName, field),
	);
	return buildBlock({
		name: `${typeName}:`,
		lines: [
			buildBlock({
				name: 'Builder:',
				lines: fieldsBuilders,
			}),
			buildBlock({
				name: 'Factory:',
				lines: fieldsFactories,
			}),
		],
	});
}

function printObjectTypeFieldBuilders(
	config: ModulePrinterConfig,
	typeName: string,
	field: string,
) {
	const parentType = getParentType(config.roots, typeName);
	const resultType = getResultType(config, typeName, field);
	const argumentsType = getArgsType(config, typeName, field);
	const contextType = getContextType();
	const infoType = getInfoType();
	const nameTypes = getFieldNameTypes(config.roots, typeName, field);
	const fieldType = typeName === config.roots.subscription ? 'SubscriptionMethods' : 'FieldMethods';
	return withTsdoc(
		getFieldTsdoc(config, typeName, field),
		`${field}: ${namespace.sdk}.${fieldType}<${resultType}, ${parentType}, ${contextType}, ${argumentsType}, ${infoType}, ${nameTypes}>`,
	);
}

function printObjectTypeFieldFactories(
	config: ModulePrinterConfig,
	typeName: string,
	field: string,
) {
	const parentType = getParentType(config.roots, typeName);
	const resultType = getResultType(config, typeName, field);
	const argumentsType = getArgsType(config, typeName, field);
	const contextType = getContextType();
	const infoType = getInfoType();
	const nameTypes = getFieldNameTypes(config.roots, typeName, field);
	const fieldType = typeName === config.roots.subscription ? 'SubscriptionField' : 'Field';
	return withTsdoc(
		getFieldTsdoc(config, typeName, field),
		`${field}: ${namespace.sdk}.${fieldType}<${resultType}, ${resultType}, ${parentType}, ${contextType}, ${argumentsType}, ${infoType}, ${nameTypes}>`,
	);
}

function getFieldTsdoc(config: ModulePrinterConfig, typeName: string, fieldName: string) {
	const field = config.globalDefinitions.objectTypeMap
		.get(typeName)
		?.fields?.find((field) => field.name.value === fieldName);
	return field == null ? null : printFieldTsdoc(config, field);
}

export function printModuleBuilder(config: ModulePrinterConfig, moduleName: string) {
	const objectTypes = config.registry.defined.objects
		.map((typeName) =>
			printObjectTypeBuilder(config.roots, typeName, config.registry.picks.objects),
		)
		.filter(Boolean);
	const builders = buildCodeBlock({
		name: '',
		lines: objectTypes,
	});
	const infoType = getInfoType();
	const contextType = getContextType();
	return [
		`export const ${pascalCase(moduleName)}Module = ${namespace.sdk}.createModuleBuilder<${contextType}, ${infoType}, BaetaModuleTypes['Builders'], BaetaModuleTypes['Factories']>(${JSON.stringify(moduleName)}, `,
		builders,
		`);`,
	].join('');
}

function printObjectTypeBuilder(
	roots: RootTypes,
	typeName: string,
	objects: Record<string, string[] | undefined>,
) {
	const fields = objects[typeName]?.map((field) =>
		printObjectTypeFieldBuilder(roots, typeName, field),
	);
	if (fields == null || fields.length === 0) {
		return '';
	}
	const content = buildCodeBlock({
		name: '',
		lines: fields,
	});
	return `${typeName}: ${namespace.sdk}.createTypeBuilder("${typeName}",${content})`;
}

function getParentType(roots: RootTypes, type: string) {
	if (getRootTypeNames(roots).includes(type)) {
		return '{}';
	}
	return `${namespace.globalTypes}.${type}`;
}

function getResultType(config: ModulePrinterConfig, type: string, field: string) {
	const fieldType = config.fieldInfo.get(type)?.get(field)?.type;
	if (fieldType == null) {
		return '{}';
	}
	return fieldType;
}

function getFieldNameTypes(roots: RootTypes, type: string, field: string) {
	if (type === roots.subscription) {
		return `"${field}"`;
	}
	return `"${type}", "${field}"`;
}

function getArgsType(config: ModulePrinterConfig, type: string, field: string) {
	const hasArgs = config.fieldInfo.get(type)?.get(field)?.hasArguments ?? false;
	if (!hasArgs) {
		return '{}';
	}
	return `${namespace.globalTypes}.${getArgsTypeName(type, field)}`;
}

function printObjectTypeFieldBuilder(roots: RootTypes, typeName: string, field: string) {
	if (typeName === roots.subscription) {
		return `${field}: ${namespace.sdk}.createSubscriptionBuilder("${typeName}", "${field}")`;
	}
	return `${field}: ${namespace.sdk}.createFieldBuilder("${typeName}", "${field}")`;
}

function getContextType() {
	return `${namespace.userTypes}.Ctx`;
}

function getInfoType() {
	return `${namespace.userTypes}.Info`;
}
