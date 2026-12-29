import { OrderMoney as OrderMoney_49b2a858d98be575cab58434e7ba4a5b } from '../../../components/OrderMoney/OrderMoney'
import { OrderChanges as OrderChanges_057b6e873ec48c080144a79b5b0a2389 } from '../../../components/OrderChanges/OrderChanges'
import { OrderCoursesCell as OrderCoursesCell_ec91b50bdcb7b6a70bf05ef4c7ab2474 } from '../../../components/OrderCoursesCell/OrderCoursesCell'
import { OrderInvoiceLink as OrderInvoiceLink_91f1a26c67d1d137fe903af2fedf505e } from '../../../components/OrderInvoiceLink/OrderInvoiceLink'
import { MoneyCell as MoneyCell_42847edcaa6a204a21596a2b6d7b35b4 } from '../../../components/AdminMoney/AdminMoney'
import { MoneyField as MoneyField_42847edcaa6a204a21596a2b6d7b35b4 } from '../../../components/AdminMoney/AdminMoney'
import { OrderFilters as OrderFilters_93713212e9d1d0e1aa36d14d73ba6d3d } from '../../../components/OrderFilters/OrderFilters'
import { BodyEditor as BodyEditor_86c0a066958e23b9e3a1c929a5761694 } from '../../../components/BodyEditor/BodyEditor'
import { LaunchGroup as LaunchGroup_4b6b230c6481e4f93c4e98a69ac1b333 } from '../../../components/LaunchGroup/LaunchGroup'
import { LaunchLetters as LaunchLetters_0b7c5a7691d89aa1e9642439cb3ab889 } from '../../../components/LaunchLetters/LaunchLetters'
import { GroupMembers as GroupMembers_727c6b54aaf7d3d03521c21ea7030a66 } from '../../../components/GroupMembers/GroupMembers'
import { LessonRowLabel as LessonRowLabel_3dcf4e00f65c6fcdb9d886fd061b7693 } from '../../../components/LessonRowLabel/LessonRowLabel'
import { ConversationView as ConversationView_2beb873ccd0835cf02a09c4f8591ed28 } from '../../../components/ConversationView/ConversationView'
import { ConversationStateCell as ConversationStateCell_ca18e566d73284a204cf83bdb5545466 } from '../../../components/ConversationState/ConversationState'
import { CabinetGuide as CabinetGuide_ccfee1eb8b480dc8b6c36d54f8d99bb5 } from '../../../components/CabinetGuide/CabinetGuide'
import { AdminIcon as AdminIcon_03be4e50e5c87021ce2c5b736a293469 } from '../../../components/AdminBrand/AdminBrand'
import { AdminLogo as AdminLogo_03be4e50e5c87021ce2c5b736a293469 } from '../../../components/AdminBrand/AdminBrand'
import { AdminNav as AdminNav_1700a30c0da522fbec43e88d69b3a23c } from '../../../components/AdminMenu/AdminNav'
import { AdminHome as AdminHome_d6cd5d3bc8e724441d928f41cd54e087 } from '../../../components/AdminHome/AdminHome'
import { ScheduleView as ScheduleView_b5ef40f2118dba0e5e0e1d728607bdc1 } from '../../../components/ScheduleView/ScheduleView'
import { LettersView as LettersView_b37a4ce90aaf53ffacd00dfc6827341f } from '../../../components/LettersView/LettersView'
import { Bitrix24View as Bitrix24View_d620f679068953f3cd8065dee816312d } from '../../../components/Bitrix24View/Bitrix24View'
import { TelegramView as TelegramView_734af6cc94d7cdc48808ba763b18d46f } from '../../../components/TelegramView/TelegramView'
import { ImportView as ImportView_fe2546789f98804490c5ed2e8c43259d } from '../../../components/ImportView/ImportView'
import { CourseInterestView as CourseInterestView_b6a9530e8dad23f80b52a8626d01944f } from '../../../components/CourseInterestView/CourseInterestView'
import { OldAddressesView as OldAddressesView_4248f8d1f1069fa2a058cf591efacd18 } from '../../../components/OldAddressesView/OldAddressesView'
import { AssistantCheckView as AssistantCheckView_ec6e0189c41c4a69611fb303565b66ab } from '../../../components/AssistantCheckView/AssistantCheckView'
import { CollectionCards as CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1 } from '@payloadcms/next/rsc'
import { VercelBlobClientUploadHandler as VercelBlobClientUploadHandler_16c82c5e25f430251a3e3ba57219ff4e } from '@payloadcms/storage-vercel-blob/client'
import { S3ClientUploadHandler as S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24 } from '@payloadcms/storage-s3/client'

/** @type import('payload').ImportMap */
export const importMap = {
  "/components/OrderMoney/OrderMoney#OrderMoney": OrderMoney_49b2a858d98be575cab58434e7ba4a5b,
  "/components/OrderChanges/OrderChanges#OrderChanges": OrderChanges_057b6e873ec48c080144a79b5b0a2389,
  "/components/OrderCoursesCell/OrderCoursesCell#OrderCoursesCell": OrderCoursesCell_ec91b50bdcb7b6a70bf05ef4c7ab2474,
  "/components/OrderInvoiceLink/OrderInvoiceLink#OrderInvoiceLink": OrderInvoiceLink_91f1a26c67d1d137fe903af2fedf505e,
  "/components/AdminMoney/AdminMoney#MoneyCell": MoneyCell_42847edcaa6a204a21596a2b6d7b35b4,
  "/components/AdminMoney/AdminMoney#MoneyField": MoneyField_42847edcaa6a204a21596a2b6d7b35b4,
  "/components/OrderFilters/OrderFilters#OrderFilters": OrderFilters_93713212e9d1d0e1aa36d14d73ba6d3d,
  "/components/BodyEditor/BodyEditor#BodyEditor": BodyEditor_86c0a066958e23b9e3a1c929a5761694,
  "/components/LaunchGroup/LaunchGroup#LaunchGroup": LaunchGroup_4b6b230c6481e4f93c4e98a69ac1b333,
  "/components/LaunchLetters/LaunchLetters#LaunchLetters": LaunchLetters_0b7c5a7691d89aa1e9642439cb3ab889,
  "/components/GroupMembers/GroupMembers#GroupMembers": GroupMembers_727c6b54aaf7d3d03521c21ea7030a66,
  "/components/LessonRowLabel/LessonRowLabel#LessonRowLabel": LessonRowLabel_3dcf4e00f65c6fcdb9d886fd061b7693,
  "/components/ConversationView/ConversationView#ConversationView": ConversationView_2beb873ccd0835cf02a09c4f8591ed28,
  "/components/ConversationState/ConversationState#ConversationStateCell": ConversationStateCell_ca18e566d73284a204cf83bdb5545466,
  "/components/CabinetGuide/CabinetGuide#CabinetGuide": CabinetGuide_ccfee1eb8b480dc8b6c36d54f8d99bb5,
  "/components/AdminBrand/AdminBrand#AdminIcon": AdminIcon_03be4e50e5c87021ce2c5b736a293469,
  "/components/AdminBrand/AdminBrand#AdminLogo": AdminLogo_03be4e50e5c87021ce2c5b736a293469,
  "/components/AdminMenu/AdminNav#AdminNav": AdminNav_1700a30c0da522fbec43e88d69b3a23c,
  "/components/AdminHome/AdminHome#AdminHome": AdminHome_d6cd5d3bc8e724441d928f41cd54e087,
  "/components/ScheduleView/ScheduleView#ScheduleView": ScheduleView_b5ef40f2118dba0e5e0e1d728607bdc1,
  "/components/LettersView/LettersView#LettersView": LettersView_b37a4ce90aaf53ffacd00dfc6827341f,
  "/components/Bitrix24View/Bitrix24View#Bitrix24View": Bitrix24View_d620f679068953f3cd8065dee816312d,
  "/components/TelegramView/TelegramView#TelegramView": TelegramView_734af6cc94d7cdc48808ba763b18d46f,
  "/components/ImportView/ImportView#ImportView": ImportView_fe2546789f98804490c5ed2e8c43259d,
  "/components/CourseInterestView/CourseInterestView#CourseInterestView": CourseInterestView_b6a9530e8dad23f80b52a8626d01944f,
  "/components/OldAddressesView/OldAddressesView#OldAddressesView": OldAddressesView_4248f8d1f1069fa2a058cf591efacd18,
  "/components/AssistantCheckView/AssistantCheckView#AssistantCheckView": AssistantCheckView_ec6e0189c41c4a69611fb303565b66ab,
  "@payloadcms/next/rsc#CollectionCards": CollectionCards_f9c02e79a4aed9a3924487c0cd4cafb1,
  "@payloadcms/storage-vercel-blob/client#VercelBlobClientUploadHandler": VercelBlobClientUploadHandler_16c82c5e25f430251a3e3ba57219ff4e,
  "@payloadcms/storage-s3/client#S3ClientUploadHandler": S3ClientUploadHandler_f97aa6c64367fa259c5bc0567239ef24
}
