import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/auth/AuthContext';
import { Loading } from './src/components/States';
import { FavouritesProvider } from './src/favourites/FavouritesContext';
import type { RootStackParamList } from './src/navigation';
import AdminBusinessAccountScreen from './src/screens/AdminBusinessAccountScreen';
import AdminBusinessesScreen from './src/screens/AdminBusinessesScreen';
import AdminCreateDiscountScreen from './src/screens/AdminCreateDiscountScreen';
import AdminDiscountsScreen from './src/screens/AdminDiscountsScreen';
import BusinessDiscountFormScreen from './src/screens/BusinessDiscountFormScreen';
import BusinessDiscountsScreen from './src/screens/BusinessDiscountsScreen';
import DiscountDetailScreen from './src/screens/DiscountDetailScreen';
import DiscountListScreen from './src/screens/DiscountListScreen';
import FavouritesScreen from './src/screens/FavouritesScreen';
import LoginScreen from './src/screens/LoginScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import VerifyStudentScreen from './src/screens/VerifyStudentScreen';
import { colors } from './src/theme';

const Stack = createNativeStackNavigator<RootStackParamList>();

function Routes() {
  const { loading } = useAuth();
  if (loading) return <Loading />; // restoring a saved login
  return (
    <NavigationContainer>
      <StatusBar style="dark" />
      <Stack.Navigator
        initialRouteName="Discounts"
        screenOptions={{ headerTintColor: colors.primaryDark, contentStyle: { backgroundColor: colors.background } }}
      >
        <Stack.Screen name="Discounts" component={DiscountListScreen} options={{ title: 'Student Discounts' }} />
        <Stack.Screen name="Detail" component={DiscountDetailScreen} options={{ title: 'Discount' }} />
        <Stack.Screen name="Login" component={LoginScreen} options={{ title: 'Log in' }} />
        <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Register' }} />
        <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
        <Stack.Screen name="VerifyStudent" component={VerifyStudentScreen} options={{ title: 'Verify student status' }} />
        <Stack.Screen name="Favourites" component={FavouritesScreen} options={{ title: 'My favourites' }} />
        <Stack.Screen name="AdminDiscounts" component={AdminDiscountsScreen} options={{ title: 'Admin: discounts' }} />
        <Stack.Screen name="AdminCreateDiscount" component={AdminCreateDiscountScreen} options={{ title: 'New discount' }} />
        <Stack.Screen name="AdminBusinesses" component={AdminBusinessesScreen} options={{ title: 'Businesses' }} />
        <Stack.Screen name="AdminBusinessAccount" component={AdminBusinessAccountScreen} options={{ title: 'Business login' }} />
        <Stack.Screen name="BusinessDiscounts" component={BusinessDiscountsScreen} options={{ title: 'My offers' }} />
        <Stack.Screen name="BusinessDiscountForm" component={BusinessDiscountFormScreen} options={{ title: 'Offer' }} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <FavouritesProvider>
        <Routes />
      </FavouritesProvider>
    </AuthProvider>
  );
}
